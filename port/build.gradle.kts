plugins {
    alias(libs.plugins.kotlin.jvm)
    application
}
dependencies {
    implementation(project(":library"))
    implementation(libs.jackson.module.kotlin)
    implementation(libs.kotlinx.coroutines.core)
    implementation(libs.kotlinx.atomicfu)
    implementation(libs.jsoup)
    implementation("org.jspecify:jspecify:1.0.0")
    implementation(libs.nicehttp)
    implementation(libs.json)
}
application { mainClass.set("lume.MainKt") }
