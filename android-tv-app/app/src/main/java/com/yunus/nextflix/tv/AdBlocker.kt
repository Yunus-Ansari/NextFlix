package com.yunus.nextflix.tv

import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

/**
 * Blocks the ad scripts that third-party players load. One of them covers the video with a fake
 * "Confirm you're not a robot" QR code, which is a scam and not part of any player.
 */
internal object AdBlocker {

    private val AD_HOSTS = setOf(
        "bablahsigns.cyou",
        "subpartproudly.com"
    )

    // The ad network changes domains often but keeps this address shape: /r6b35757043b58/154554
    private val AD_SCRIPT_PATH = Regex("""^/r[A-Za-z0-9]{10,16}/\d{5,7}$""")

    fun shouldBlock(uri: Uri, isMainFrame: Boolean): Boolean {
        if (isMainFrame) return false
        val host = uri.host?.lowercase() ?: return false
        if (AD_HOSTS.any { host == it || host.endsWith(".$it") }) return true
        return AD_SCRIPT_PATH.matches(uri.path ?: "")
    }

    /** An empty script that loads fine, so the player doesn't fall back to a second ad server. */
    fun emptyResponse(): WebResourceResponse = WebResourceResponse(
        "application/javascript",
        "utf-8",
        ByteArrayInputStream(ByteArray(0))
    )
}
