from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path='/usr/bin/chromium')

    page = browser.new_page(viewport={'width': 430, 'height': 900})
    page.add_init_script("""
      window.__sent = [];
      const output = { id: 'fake-out', name: 'Pedaleira simulada', send: bytes => window.__sent.push([...bytes]) };
      const access = { outputs: new Map([['fake-out', output]]), inputs: new Map(), onstatechange: null };
      Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: async () => access });
    """)
    page.goto('http://localhost:4173/?simulator=1')
    page.wait_for_selector('#nav .tab')
    profile_count = page.locator('.prof option').count()
    assert profile_count >= 30, profile_count
    page.locator('#conn').click()
    page.wait_for_timeout(50)
    assert 'MIDI' in page.locator('#connectionTitle').inner_text()
    page.locator('.tab[data-t="pedalboard"]').click()
    page.locator('.out').last.select_option('fake-out')
    page.locator('.pre').first.click()
    page.wait_for_timeout(50)
    sent = page.evaluate('window.__sent')
    assert any(x[0] == 0xC0 and x[1] == 0 for x in sent), sent
    page.locator('.prof').last.select_option('line-6-hx-stomp')
    page.locator('.act').filter(has_text='FS1').click()
    page.wait_for_timeout(50)
    sent = page.evaluate('window.__sent')
    assert any(x[0] == 0xB0 and x[1] == 49 and x[2] == 127 for x in sent), sent
    midi_flow = {'profile_count': profile_count, 'sent_messages': len(sent)}
    page.close()

    no_midi = browser.new_page(viewport={'width': 430, 'height': 900})
    no_midi.add_init_script("""
      delete navigator.requestMIDIAccess;
    """)
    no_midi.goto('http://localhost:4173/?simulator=1')
    no_midi.wait_for_selector('.simulator')
    no_midi.locator('.simulator').click()
    no_midi.wait_for_timeout(50)
    assert 'Simulador MIDI ativo' in no_midi.locator('#connectionTitle').inner_text()
    assert no_midi.locator('.out').last.locator('option').filter(has_text='MIDI Simulator').count() == 1
    no_midi.close()
    browser.close()
    print({'ok': True, 'checks': ['profiles', 'permission-flow', 'program-change', 'footswitch-cc', 'unsupported-browser-simulator'], **midi_flow})
