package com.roses

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.razorpay.Checkout
import com.razorpay.PaymentData
import org.json.JSONArray
import org.json.JSONObject

class RazorpayModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = NAME

  @ReactMethod
  fun openCheckout(options: ReadableMap, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Unable to launch Razorpay without an active screen.")
      return
    }

    if (pendingPromise != null) {
      promise.reject("PAYMENT_IN_PROGRESS", "Another payment session is already open.")
      return
    }

    pendingPromise = promise

    UiThreadUtil.runOnUiThread {
      try {
        Checkout.preload(reactApplicationContext.applicationContext)
        val checkout = Checkout()
        if (options.hasKey("key") && !options.getString("key").isNullOrBlank()) {
          checkout.setKeyID(options.getString("key"))
        }

        val payload = readableMapToJson(options)
        checkout.open(activity, payload)
      } catch (ex: Exception) {
        val activePromise = pendingPromise
        pendingPromise = null
        activePromise?.reject("CHECKOUT_OPEN_FAILED", ex.message ?: "Failed to open Razorpay.", ex)
      }
    }
  }

  private fun readableMapToJson(map: ReadableMap): JSONObject {
    val json = JSONObject()
    val iterator = map.keySetIterator()
    while (iterator.hasNextKey()) {
      val key = iterator.nextKey()
      when (map.getType(key)) {
        com.facebook.react.bridge.ReadableType.Null -> json.put(key, JSONObject.NULL)
        com.facebook.react.bridge.ReadableType.Boolean -> json.put(key, map.getBoolean(key))
        com.facebook.react.bridge.ReadableType.Number -> json.put(key, map.getDouble(key))
        com.facebook.react.bridge.ReadableType.String -> json.put(key, map.getString(key))
        com.facebook.react.bridge.ReadableType.Map -> {
          val nested = map.getMap(key)
          if (nested != null) {
            json.put(key, readableMapToJson(nested))
          }
        }
        com.facebook.react.bridge.ReadableType.Array -> {
          val arr = map.getArray(key)
          if (arr != null) {
            val jsonArr = JSONArray()
            for (i in 0 until arr.size()) {
              when (arr.getType(i)) {
                com.facebook.react.bridge.ReadableType.String -> jsonArr.put(arr.getString(i))
                com.facebook.react.bridge.ReadableType.Number -> jsonArr.put(arr.getDouble(i))
                com.facebook.react.bridge.ReadableType.Boolean -> jsonArr.put(arr.getBoolean(i))
                com.facebook.react.bridge.ReadableType.Map -> {
                  val sub = arr.getMap(i)
                  if (sub != null) {
                    jsonArr.put(readableMapToJson(sub))
                  }
                }
                else -> {}
              }
            }
            json.put(key, jsonArr)
          }
        }
      }
    }
    return json
  }

  companion object {
    const val NAME = "RazorpayCheckout"
    @Volatile
    private var pendingPromise: Promise? = null

    fun handlePaymentSuccess(razorpayPaymentId: String?, paymentData: PaymentData?) {
      val promise = pendingPromise ?: return
      pendingPromise = null
      val result = Arguments.createMap().apply {
        putString("razorpay_payment_id", razorpayPaymentId ?: paymentData?.paymentId ?: "")
        putString("razorpay_order_id", paymentData?.orderId ?: "")
        putString("razorpay_signature", paymentData?.signature ?: "")
      }
      promise.resolve(result)
    }

    fun handlePaymentError(code: Int, description: String?, paymentData: PaymentData?) {
      val promise = pendingPromise ?: return
      pendingPromise = null
      val details = paymentData?.data?.toString()
      promise.reject(
          "PAYMENT_ERROR_$code",
          description ?: details ?: "Payment was cancelled or failed.",
      )
    }
  }
}
