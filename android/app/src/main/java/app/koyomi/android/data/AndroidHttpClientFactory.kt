package app.koyomi.android.data

import app.koyomi.shared.network.createKoyomiHttpClient
import io.ktor.client.HttpClient
import io.ktor.client.engine.okhttp.OkHttp
import java.security.SecureRandom
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.X509TrustManager

object AndroidHttpClientFactory {
    fun create(allowSelfSigned: Boolean): HttpClient {
        val engine = OkHttp.create {
            config {
                retryOnConnectionFailure(true)
                if (allowSelfSigned) {
                    val trustManager = TrustAllManager
                    val sslContext = SSLContext.getInstance("TLS").apply {
                        init(null, arrayOf(trustManager), SecureRandom())
                    }
                    sslSocketFactory(sslContext.socketFactory, trustManager)
                    hostnameVerifier { _, _ -> true }
                }
            }
        }
        return createKoyomiHttpClient(engine)
    }

    private object TrustAllManager : X509TrustManager {
        override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
        override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
        override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
    }
}
