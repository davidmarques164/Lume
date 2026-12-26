package com.lagradost.cloudstream3.plugins

abstract class Plugin : BasePlugin() {
    open fun load(context: android.content.Context) {}
    override fun load() = load(android.content.Context())
}
