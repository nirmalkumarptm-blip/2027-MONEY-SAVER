package com.nirmal.moneysaver2027

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var pendingPdfBytes: ByteArray? = null
    private var pendingPdfName: String = "money-saver-report.pdf"
    private val createPdfRequestCode = 4107

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)

        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = true
        webView.settings.allowContentAccess = true
        webView.addJavascriptInterface(AndroidDownloadBridge(), "AndroidDownload")
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                return openExternalPayment(request.url.toString())
            }

            @Deprecated("Deprecated in Android API")
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
                return openExternalPayment(url)
            }
        }
        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    inner class AndroidDownloadBridge {
        @JavascriptInterface
        fun savePdf(base64Data: String, fileName: String) {
            try {
                pendingPdfBytes = Base64.decode(base64Data, Base64.DEFAULT)
                pendingPdfName = fileName.substringAfterLast('/').substringAfterLast('\\')
                    .ifBlank { "money-saver-report.pdf" }
                runOnUiThread {
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "application/pdf"
                        putExtra(Intent.EXTRA_TITLE, pendingPdfName)
                    }
                    try {
                        startActivityForResult(intent, createPdfRequestCode)
                    } catch (_: Exception) {
                        pendingPdfBytes = null
                        Toast.makeText(this@MainActivity, "Unable to open file save screen.", Toast.LENGTH_LONG).show()
                    }
                }
            } catch (_: Exception) {
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Unable to prepare PDF file.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != createPdfRequestCode) return

        val bytes = pendingPdfBytes
        pendingPdfBytes = null
        if (resultCode != RESULT_OK || data?.data == null || bytes == null) {
            Toast.makeText(this, "PDF save cancelled.", Toast.LENGTH_SHORT).show()
            return
        }

        try {
            contentResolver.openOutputStream(data.data!!)?.use { it.write(bytes) }
                ?: throw IllegalStateException("Could not open destination")
            Toast.makeText(this, "PDF saved successfully.", Toast.LENGTH_LONG).show()
        } catch (_: Exception) {
            Toast.makeText(this, "Could not save PDF. Please choose another folder.", Toast.LENGTH_LONG).show()
        }
    }

    private fun openExternalPayment(url: String): Boolean {
        if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("file://")) return false
        return try {
            val intent = if (url.startsWith("intent://")) {
                Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
            } else {
                Intent(Intent.ACTION_VIEW, Uri.parse(url))
            }
            startActivity(intent)
            true
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "No compatible UPI app found.", Toast.LENGTH_LONG).show()
            true
        } catch (_: Exception) {
            Toast.makeText(this, "Unable to open payment app.", Toast.LENGTH_LONG).show()
            true
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }
}
