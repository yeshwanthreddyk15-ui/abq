package com.roses

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.Display
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.razorpay.PaymentData
import com.razorpay.PaymentResultWithDataListener

class MainActivity : ReactActivity(), PaymentResultWithDataListener {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "abq"

  /**
   * Returns a multi-display-safe [ReactActivityDelegate] so opening the app on the phone
   * and on a virtual mirrored display simultaneously does not tear down the shared ReactHost.
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      MultiDisplayReactActivityDelegate(this, mainComponentName)

  override fun onPaymentSuccess(razorpayPaymentId: String?, paymentData: PaymentData?) {
    RazorpayModule.handlePaymentSuccess(razorpayPaymentId, paymentData)
  }

  override fun onPaymentError(code: Int, description: String?, paymentData: PaymentData?) {
    RazorpayModule.handlePaymentError(code, description, paymentData)
  }

  private class MultiDisplayReactActivityDelegate(
      activity: MainActivity,
      mainComponentName: String,
  ) : DefaultReactActivityDelegate(activity, mainComponentName) {

    override fun onCreate(savedInstanceState: Bundle?) {
      val hostActivity = reactActivity as MainActivity
      val displayId = getActivityDisplayId(hostActivity)
      val sameDisplayDuplicates =
          liveActivities.filter { existing ->
            existing !== hostActivity &&
                !existing.isFinishing &&
                !existing.isDestroyed &&
                getActivityDisplayId(existing) == displayId
          }

      if (!liveActivities.contains(hostActivity)) {
        liveActivities.add(hostActivity)
      }
      sameDisplayDuplicates.forEach { it.finish() }

      super.onCreate(savedInstanceState)
    }

    override fun onResume() {
      val hostActivity = reactActivity as MainActivity
      resumedActivities.remove(hostActivity)
      resumedActivities.add(hostActivity)
      super.onResume()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
      val hostActivity = reactActivity as MainActivity
      if (hasFocus && resumedActivities.contains(hostActivity)) {
        resumedActivities.remove(hostActivity)
        resumedActivities.add(hostActivity)
        reactHost?.onHostResume(hostActivity, hostActivity)
      }
      super.onWindowFocusChanged(hasFocus)
    }

    override fun onPause() {
      val hostActivity = reactActivity as MainActivity
      resumedActivities.remove(hostActivity)

      val nextResumed =
          resumedActivities.lastOrNull { !it.isFinishing && !it.isDestroyed }
      if (nextResumed != null) {
        // Keep the shared ReactHost running cleanly for the remaining active window.
        reactHost?.onHostResume(nextResumed, nextResumed)
        return
      }

      val host = reactHost
      if (host != null) {
        host.onHostPause()
      } else {
        super.onPause()
      }
    }

    override fun onDestroy() {
      val hostActivity = reactActivity as MainActivity
      resumedActivities.remove(hostActivity)
      liveActivities.remove(hostActivity)

      val remaining =
          resumedActivities.lastOrNull { !it.isFinishing && !it.isDestroyed }
              ?: liveActivities.lastOrNull { !it.isFinishing && !it.isDestroyed }

      if (remaining != null) {
        // Only unmount this Activity's React surface; keep ReactHost alive for `remaining`.
        reactDelegate?.unloadApp()
        val host = reactHost
        if (host != null) {
          val isRemainingResumed = resumedActivities.contains(remaining)
          host.onHostResume(remaining, remaining)
          if (!isRemainingResumed) {
            host.onHostPause(remaining)
          }
        }
        return
      }

      super.onDestroy()
    }
  }

  private companion object {
    private val liveActivities = mutableListOf<MainActivity>()
    private val resumedActivities = mutableListOf<MainActivity>()

    private fun getActivityDisplayId(activity: Activity): Int {
      return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        activity.display?.displayId ?: Display.DEFAULT_DISPLAY
      } else {
        @Suppress("DEPRECATION")
        activity.windowManager?.defaultDisplay?.displayId ?: Display.DEFAULT_DISPLAY
      }
    }
  }
}
