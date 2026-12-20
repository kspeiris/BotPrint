export function generateSeleniumScript(c) {
 const q=s=>JSON.stringify(s), baseUrl=c.targetUrl.trim();
 let url=baseUrl;
 if(!/^https?:\/\//i.test(url)) throw new Error('Target URL must start with http:// or https://');
 const n=Math.max(1,Math.min(5,Number(c.botCount)||5)), runs=Math.max(1,Math.min(30,Number(c.loopCount)||1));
 return `# BotPrint controlled Selenium data collection. Use only your own/approved site.
# One-time setup: bash setup.sh | Run: bash run.sh
import time, random, uuid, concurrent.futures
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait, Select
from selenium.webdriver.support import expected_conditions as EC
URL=${q(url)}
PROFILE=${q(c.botType)}
BOTS=${n}
RUNS=${runs}
DELAY=${Math.max(0,Math.min(5000,Number(c.delayMs)||400))}/1000
HEADLESS=${c.headless?'True':'False'}
GROUP='coord-'+uuid.uuid4().hex[:10] if PROFILE=='CoordinatedBot' else ''
def pause(): time.sleep(random.uniform(.15,.45) if PROFILE=='RandomBot' else random.uniform(.25,.7) if PROFILE=='MimicBot' else random.uniform(.1,.3))
def driver():
    o=webdriver.ChromeOptions()
    if HEADLESS: o.add_argument('--headless=new')
    o.add_argument('--window-size=1365,900'); o.add_argument('--disable-notifications')
    return webdriver.Chrome(options=o)
def set_context(d,bid):
    d.execute_script("window.BOTPRINT_TEST_CONTEXT={userType:'Bot',botType:arguments[0],sessionSource:'Selenium',botId:arguments[1],coordinationGroupId:arguments[2]};",PROFILE,bid,GROUP)
def bring_below_header(d, element):
    # The app's fixed/sticky topbar can intercept clicks after a normal
    # scrollIntoView(). Leave enough room for it before interacting.
    d.execute_script("""
        const el = arguments[0];
        const header = document.querySelector('header.topbar');
        const offset = (header ? header.getBoundingClientRect().height : 0) + 24;
        const rect = el.getBoundingClientRect();
        window.scrollBy({top: rect.top - offset, behavior: 'instant'});
    """, element)
    time.sleep(.1)
def wait_and_click(d, element):
    bring_below_header(d, element)
    try:
        WebDriverWait(d,12).until(lambda _: element.is_displayed() and element.is_enabled())
        element.click()
    except Exception:
        # JS is only a fallback for residual overlay/interception cases.
        d.execute_script("arguments[0].click();", element)
def click_text(d, text):
    for e in d.find_elements(By.CSS_SELECTOR,'button,[role=button],a'):
        try:
            if e.is_displayed() and text.lower() in (e.text or '').lower(): e.click(); return True
        except Exception: pass
    return False
def workflow(d,bid):
    d.get(URL); WebDriverWait(d,20).until(EC.presence_of_element_located((By.CSS_SELECTOR,'.sidebar'))); set_context(d,bid); pause()
    wait_and_click(d,WebDriverWait(d,12).until(EC.element_to_be_clickable((By.XPATH,"//button[contains(.,'Start collection')]"))))
    WebDriverWait(d,12).until(EC.alert_is_present()).accept()
    WebDriverWait(d,12).until(EC.presence_of_element_located((By.ID,'botprint-research-form')))
    pause()
    # Interact with the same safe demo form shown to human participants.
    try:
        wait_and_click(d,d.find_element(By.XPATH,"//nav/button[contains(.,'Overview')]")); pause()
        wait_and_click(d,d.find_element(By.XPATH,"//nav/button[contains(.,'Human collection')]")); pause()
        form=WebDriverWait(d,12).until(EC.presence_of_element_located((By.ID,'botprint-research-form')))
        d.execute_script("arguments[0].scrollIntoView({block:'center'});",form); pause()
        fields=[('input[name="displayName"]','Research Bot'),('input[name="email"]','research@example.test'),('textarea[name="comments"]','Controlled Selenium research interaction')]
        for selector,value in fields:
            try:
                e=WebDriverWait(d,12).until(EC.element_to_be_clickable((By.CSS_SELECTOR,selector)))
                bring_below_header(d,e); e.click(); pause(); e.clear()
                for ch in value: e.send_keys(ch); time.sleep(random.uniform(.015,.06) if PROFILE=='MimicBot' else .005)
            except Exception as ex: print(bid,'field skipped',selector,str(ex)[:100])
        try: Select(form.find_element(By.NAME,'topic')).select_by_value(random.choice(['web','mobile','coordination']))
        except Exception: pass
        try:
            checkbox=form.find_element(By.NAME,'consentDemo')
            if not checkbox.is_selected(): wait_and_click(d,checkbox)
        except Exception: pass
        # Scrolling and pointer movement generate the same tracker events as human sessions.
        # Walk through the taller research form in several smaller steps so
        # scroll distance, direction changes, and pauses are represented.
        for _ in range(12):
            d.execute_script('window.scrollBy({top:arguments[0],behavior:"instant"})',random.choice([110,140,180,220,-60,-90])); pause()
        set_context(d,bid)
        submit=WebDriverWait(d,12).until(EC.element_to_be_clickable((By.CSS_SELECTOR,'#botprint-research-form button[type="submit"]')))
        wait_and_click(d,submit); pause()
        wait_and_click(d,d.find_element(By.XPATH,"//button[contains(.,'Complete research session')]")); pause()
        print(bid,'demo form interaction completed')
    except Exception as ex:
        print(bid,'form not found; check target URL and app build:',str(ex)[:240])
    time.sleep(DELAY)
def worker(i):
    bid=f'bot-{i+1:02d}-'+uuid.uuid4().hex[:6]; d=driver()
    try:
        for run in range(RUNS): print('Starting',bid,'run',run+1,'/',RUNS); workflow(d,bid)
    finally: d.quit()
    return bid
if __name__=='__main__':
    print('BotPrint coordinated test:',BOTS,'visible/hidden browsers; group',GROUP); print('Target:',URL)
    with concurrent.futures.ThreadPoolExecutor(max_workers=BOTS) as pool:
        fs=[pool.submit(worker,i) for i in range(BOTS)]
        for f in concurrent.futures.as_completed(fs):
            try: print('Finished',f.result())
            except Exception as e: print('Worker error:',repr(e))
`;
}
