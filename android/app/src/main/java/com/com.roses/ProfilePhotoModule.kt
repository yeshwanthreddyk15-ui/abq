package com.roses

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

class ProfilePhotoModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  private var pendingPromise: Promise? = null
  private val executor = Executors.newSingleThreadExecutor()

  private val activityEventListener =
      object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?,
        ) {
          if (requestCode != PICK_IMAGE_REQUEST) {
            return
          }
          val promise = pendingPromise
          pendingPromise = null
          if (promise == null) {
            return
          }

          val uri = data?.data
          if (resultCode != Activity.RESULT_OK || uri == null) {
            promise.reject("CANCELLED", "Photo selection was cancelled.")
            return
          }

          executor.execute {
            try {
              val savedUri = saveScaledAvatar(uri)
              promise.resolve(savedUri)
            } catch (ex: Exception) {
              promise.reject(
                  "PHOTO_SAVE_FAILED",
                  ex.message ?: "Unable to read the selected image.",
                  ex,
              )
            }
          }
        }
      }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = NAME

  @ReactMethod
  fun pickProfilePhoto(promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Unable to open gallery without an active screen.")
      return
    }

    if (pendingPromise != null) {
      promise.reject("PICKER_IN_PROGRESS", "Photo picker is already open.")
      return
    }

    pendingPromise = promise

    UiThreadUtil.runOnUiThread {
      try {
        val pickIntent =
            Intent(Intent.ACTION_GET_CONTENT).apply {
              type = "image/*"
              addCategory(Intent.CATEGORY_OPENABLE)
            }
        val chooser = Intent.createChooser(pickIntent, "Select Profile Photo")
        activity.startActivityForResult(chooser, PICK_IMAGE_REQUEST)
      } catch (ex: Exception) {
        val activePromise = pendingPromise
        pendingPromise = null
        activePromise?.reject(
            "PICKER_OPEN_FAILED",
            ex.message ?: "Unable to open photo picker.",
            ex,
        )
      }
    }
  }

  private fun saveScaledAvatar(sourceUri: Uri): String {
    val resolver = reactApplicationContext.contentResolver
    val boundsOptions = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(sourceUri)?.use { stream ->
      BitmapFactory.decodeStream(stream, null, boundsOptions)
    }

    var sampleSize = 1
    val maxDim = maxOf(boundsOptions.outWidth, boundsOptions.outHeight)
    while (maxDim / sampleSize > 1024) {
      sampleSize *= 2
    }

    val decodeOptions = BitmapFactory.Options().apply { inSampleSize = sampleSize }
    val decoded =
        resolver.openInputStream(sourceUri)?.use { stream ->
          BitmapFactory.decodeStream(stream, null, decodeOptions)
        } ?: throw IllegalStateException("Could not decode selected image.")

    val maxSide = 512
    val scale = minOf(1.0f, maxSide.toFloat() / maxOf(decoded.width, decoded.height).toFloat())
    val targetBitmap =
        if (scale < 1.0f) {
          val w = maxOf(1, (decoded.width * scale).toInt())
          val h = maxOf(1, (decoded.height * scale).toInt())
          Bitmap.createScaledBitmap(decoded, w, h, true).also {
            if (it !== decoded) {
              decoded.recycle()
            }
          }
        } else {
          decoded
        }

    val dir = reactApplicationContext.filesDir
    dir.listFiles()?.forEach { file ->
      if (file.name.startsWith("abq_profile_") && file.name.endsWith(".jpg")) {
        file.delete()
      }
    }

    val outFile = File(dir, "abq_profile_${System.currentTimeMillis()}.jpg")
    FileOutputStream(outFile).use { fos ->
      targetBitmap.compress(Bitmap.CompressFormat.JPEG, 85, fos)
    }
    targetBitmap.recycle()
    return Uri.fromFile(outFile).toString()
  }

  companion object {
    const val NAME = "ProfilePhotoModule"
    private const val PICK_IMAGE_REQUEST = 48192
  }
}
