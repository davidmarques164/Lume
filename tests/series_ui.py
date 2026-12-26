"""Test against a running disposable Lume host with an empty plugins folder."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=os.getenv('LUME_CHROME'))
    page = browser.new_page()
    page.on('dialog', lambda d: d.accept())
    page.goto('http://127.0.0.1:17642')
    assert not page.evaluate('packages()')
    page.evaluate('state.lietChecked=true;state.demo=false;save();render()')
    page.click('#open')
    page.click('[data-pane=extensions]')
    page.set_input_files('#csFile', Path(__file__).parent / 'fixture' / 'duo.cs3')
    page.click('#csView')
    page.wait_for_function('getCSRows().length===2')
    assert page.locator('.tile').count()==1
    for trigger,n in [('.tile',2),('#hero .primary',1)]:
        page.click(trigger)
        page.wait_for_selector('.episodeRow')
        assert page.locator('.episodeRow').count()==2
        assert page.evaluate('player.hidden && !document.fullscreenElement && !video')
        page.locator('.episodeRow').nth(n-1).click()
        page.wait_for_function('n=>video?.currentTime>0 && video.src.endsWith("/"+n+".mp4") && index===1',arg=n)
        assert page.evaluate('document.fullscreenElement===player')
        page.evaluate('leave()')
        page.wait_for_function('!document.fullscreenElement')
    page.evaluate("async()=>{const [p]=await packages();if(p.name==='Lume Local')await packages('remove',p.id)}")
    browser.close()
