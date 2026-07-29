package app.koyomi.android.data

import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest

internal class CoverDiskCache(
    private val directory: File,
    private val maxSizeBytes: Long,
) {
    @Synchronized
    fun read(url: String): ByteArray? {
        val file = cacheFile(url)
        if (!file.isFile) return null
        file.setLastModified(System.currentTimeMillis())
        return file.readBytes()
    }

    @Synchronized
    fun write(url: String, bytes: ByteArray) {
        directory.mkdirs()
        val target = cacheFile(url)
        val temporary = File.createTempFile("cover-", ".pending", directory)
        try {
            temporary.writeBytes(bytes)
            Files.move(
                temporary.toPath(),
                target.toPath(),
                StandardCopyOption.REPLACE_EXISTING,
            )
        } finally {
            temporary.delete()
        }
        target.setLastModified(System.currentTimeMillis())
        trimToSize()
    }

    @Synchronized
    fun remove(url: String) {
        cacheFile(url).delete()
    }

    private fun cacheFile(url: String): File =
        directory.resolve("${url.sha256()}.image")

    private fun trimToSize() {
        val files = directory.listFiles()
            .orEmpty()
            .filter { it.isFile && it.extension == "image" }
            .sortedBy(File::lastModified)
        var totalSize = files.sumOf(File::length)

        files.forEach { file ->
            if (totalSize <= maxSizeBytes) return
            totalSize -= file.length()
            file.delete()
        }
    }
}

private fun String.sha256(): String =
    MessageDigest.getInstance("SHA-256")
        .digest(toByteArray(Charsets.UTF_8))
        .joinToString(separator = "") { byte -> "%02x".format(byte) }
