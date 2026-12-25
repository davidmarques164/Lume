inc=$(python -c 'import ziglang; print(ziglang.__path__[0])')/lib/libc/include
python -m ziglang cc -target x86_64-windows-gnu -Os -nostdlib -isystem "$inc/any-windows-any" -Wl,--subsystem,windows -o Lume/Lume.exe Lume/src/launcher.c -lkernel32 -luser32 -lshell32 -lshlwapi
