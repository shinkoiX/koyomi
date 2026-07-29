package app.koyomi.feature.reader

import android.content.Context
import android.content.Intent

private const val ChatGptPackageName = "com.openai.chatgpt"

internal fun buildChatGptMessage(
    prompt: String,
    content: String,
): String {
    val trimmedPrompt = prompt.trim()
    return when {
        trimmedPrompt.isEmpty() -> content
        content.isEmpty() -> trimmedPrompt
        else -> "$trimmedPrompt\n\n$content"
    }
}

internal fun Context.sendReaderTextToChatGpt(
    prompt: String,
    selection: String,
) {
    launchChatGptIntent(
        Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_TEXT, buildChatGptMessage(prompt, selection)),
    )
}

internal fun Context.launchChatGptIntent(contentIntent: Intent) {
    val directIntent = Intent(contentIntent).setPackage(ChatGptPackageName)
    startActivity(
        if (directIntent.resolveActivity(packageManager) != null) {
            directIntent
        } else {
            Intent.createChooser(contentIntent, null)
        },
    )
}
