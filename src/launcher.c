#define UNICODE
#include <windows.h>
#include <shellapi.h>
#include <shlwapi.h>
static WCHAR path[2048],url[8192],arg[8300],browser[2048];
static const WCHAR *locations[]={L"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe",L"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe",L"%LOCALAPPDATA%\\Microsoft\\Edge\\Application\\msedge.exe",L"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"};
unsigned long _tls_index;
void wWinMainCRTStartup(void){
 DWORD n=GetModuleFileNameW(NULL,path,2048),length=8192;
 if(!n||n>=2000)goto error;
 while(n && path[n-1]!=L'\\')n--;
 path[n]=0;
 lstrcatW(path,L"index.html");
 if(GetFileAttributesW(path)==INVALID_FILE_ATTRIBUTES || FAILED(UrlCreateFromPathW(path,url,&length,0)))goto error;
 lstrcpyW(arg,L"--app=\"");lstrcatW(arg,url);lstrcatW(arg,L"\"");
 for(int i=0;i<4;i++){
 DWORD size=ExpandEnvironmentStringsW(locations[i],browser,2048);
 if(size && size<=2048 && GetFileAttributesW(browser)!=INVALID_FILE_ATTRIBUTES && (INT_PTR)ShellExecuteW(NULL,L"open",browser,arg,NULL,SW_SHOW)>32)ExitProcess(0);
 }
 if((INT_PTR)ShellExecuteW(NULL,L"open",path,NULL,NULL,SW_SHOW)>32)ExitProcess(0);
 error: MessageBoxW(NULL,L"Extraia a pasta inteira e abra index.html no Edge.",L"Lume",MB_ICONERROR);ExitProcess(1);
}
