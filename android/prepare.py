from pathlib import Path
from shutil import copyfile
root = Path('upstream/app')
src = root / 'src/main/java'
target = src / 'lume'
target.mkdir(exist_ok=True)
copyfile('port/src/main/kotlin/Engine.kt', target / 'Engine.kt')
copyfile('android/LumeSocket.kt', target / 'LumeSocket.kt')
activity = src / 'com/lagradost/cloudstream3/MainActivity.kt'
code = activity.read_text(encoding='utf8')
marker = 'super.onCreate(savedInstanceState)'
assert code.count(marker) == 1
if 'lume.LumeSocket.start()' not in code:
    activity.write_text(code.replace(marker,marker+'\n        lume.LumeSocket.start()'),encoding='utf8')
build = root / 'build.gradle.kts'
with build.open('a') as out:
    out.write('\ndependencies { implementation(libs.kotlinx.atomicfu) }\n')
