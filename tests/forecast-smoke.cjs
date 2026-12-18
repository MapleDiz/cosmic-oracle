const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

function makeElement(id) {
  const el = {
    id, value: "", textContent: "", hidden: false, max: "",
    dataset: {}, attributes: {}, children: [], listeners: {}, className: "",
    style: { setProperty() {} },
    classList: {
      values: new Set(),
      add(...names) { names.forEach((n) => this.values.add(n)); },
      remove(...names) { names.forEach((n) => this.values.delete(n)); },
      toggle(name, force) {
        if (force === undefined) force = !this.values.has(name);
        if (force) this.values.add(name); else this.values.delete(name);
        return force;
      },
      contains(name) { return this.values.has(name); }
    },
    addEventListener(name, fn) { this.listeners[name] = fn; },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    replaceChildren(...nodes) { this.children = nodes; },
    focus() {}
  };
  return el;
}

const ids = new Map();
const get = (id) => {
  if (!ids.has(id)) ids.set(id, makeElement(id));
  return ids.get(id);
};
const tabs = ["day","week","month","year"].map((period) => { const el=makeElement("tab-"+period); el.dataset.period=period; return el; });
const adSlots = [makeElement("ad1"),makeElement("ad2")];
const documentListeners = {};
const document = {
  addEventListener(name, fn) { documentListeners[name] = fn; },
  getElementById: get,
  createElement: (tag) => makeElement(tag),
  querySelectorAll(selector) {
    if (selector === ".forecast-tab") return tabs;
    if (selector === ".ad-slot") return adSlots;
    return [];
  }
};
const storage = new Map();
const context = {
  console, document, Date, Math, JSON, Object, String, Number, Promise, URL,
  localStorage: { getItem: (k) => storage.has(k) ? storage.get(k) : null, setItem: (k,v) => storage.set(k,v) },
  matchMedia: () => ({ matches: false }),
  setTimeout: (fn) => { fn(); return 1; },
  clearTimeout: () => {},
  requestAnimationFrame: (fn) => { fn(); return 1; },
  cancelAnimationFrame: () => {},
  innerWidth: 1000, innerHeight: 800
};
context.window = context;
context.addEventListener = () => {};
context.location = {hash:""};
context.history = {pushState(_s,_t,hash) { context.location.hash = hash; }};
context.mountPalm = () => {get("palmApp").mounted = true;};
context.mountTarot = () => {get("tarotApp").mounted = true;};
context.scrollTo = () => {};
vm.createContext(context);

const astronomySource = fs.readFileSync("assets/astronomy.browser.min.js", "utf8");
vm.runInContext(astronomySource, context);
assert.ok(context.Astronomy, "Astronomy Engine must load into the browser global");
assert.equal(typeof context.Astronomy.SunPosition, "function");
const appSource = fs.readFileSync("script.js", "utf8");
new vm.Script(appSource, { filename: "script.js" });
vm.runInContext(appSource, context, { filename: "script.js" });
assert.equal(typeof documentListeners.DOMContentLoaded, "function", "app registers DOM ready callback");
documentListeners.DOMContentLoaded();

get("userName").value = "Тест";
get("birthDate").value = "1990-04-15";
get("birthDate").listeners.input();
assert.equal(get("autoSign").textContent,"Овен");
(async () => {
  for (const [tab,panel] of [["openCompatibility","compatibilitySection"],["openPalm","palm"],["openTarot","tarot"],["openForecast","forecast"]]) {
    get(tab).listeners.click();
    assert.equal(get(panel).hidden,false);
    assert.equal(["forecast","compatibilitySection","palm","tarot"].filter(id=>!get(id).hidden).length,1);
  }
  assert.ok(get("palmApp").mounted && get("tarotApp").mounted);
  await get("profileForm").listeners.submit({ preventDefault() {} });
  assert.equal(get("resultScreen").hidden, false, "results screen should render");
  assert.match(get("transitSummary").textContent, /Астрономический расчёт выполнен локально/, "real ephemeris should be used, not fallback");
  assert.equal(get("planetChips").children.length, 7, "seven planetary position chips should render");

  assert.equal(JSON.parse(storage.get("cosmicOracleProfile")).zodiac,"aries");
  for (const [i,sign] of ["Козерог","Водолей","Рыбы","Овен","Телец","Близнецы","Рак","Лев","Дева","Весы","Скорпион","Стрелец"].entries()) {
    get("birthDate").value="2000-"+String(i+1).padStart(2,"0")+"-10";
    get("birthDate").listeners.input();
    assert.equal(get("autoSign").textContent,sign);
  }
  const forecasts = {};
  for (let i=0;i<tabs.length;i++) {
    tabs[i].listeners.click();
    forecasts[tabs[i].dataset.period] = get("forecastText").textContent;
    assert.ok(forecasts[tabs[i].dataset.period].length > 75 && forecasts[tabs[i].dataset.period].length <= 160, "forecast text should be concise for "+tabs[i].dataset.period);
    assert.ok(get("loveValue").textContent.length > 30, "relationship guidance should render");
    assert.ok(get("workValue").textContent.length > 30, "work guidance should render");
    assert.ok(get("moneyValue").textContent.length > 30, "money guidance should render");
    assert.ok(get("wellbeingValue").textContent.length > 30, "wellbeing guidance should render");
  }
  assert.equal(new Set(Object.values(forecasts)).size, 4, "day/week/month/year forecasts must not repeat verbatim");
  const before = get("forecastText").textContent;
  get("newForecast").listeners.click();
  const after = get("forecastText").textContent;
  assert.notEqual(after, before, "alternate forecast button must actually change the reading");

  get("openCompatibility").listeners.click();
  assert.equal(get("compatibilitySection").hidden,false,"compatibility section opens");
  get("compatNameA").value = "Анна";
  get("compatGenderA").value = "female";
  get("compatBirthA").value = "1992-03-25";
  get("compatNameB").value = "Александр";
  get("compatGenderB").value = "male";
  get("compatBirthB").value = "1990-09-07";
  get("compatibilityForm").listeners.submit({preventDefault() {}});
  assert.equal(get("compatibilityResult").hidden,false,"compatibility output appears after submit");
  const scoreA = get("compatOverallScore").textContent;
  const dims = ["compatNamesScore","compatZodiacScore","compatLoveScore","compatFamilyScore","compatWorkScore","compatHomeScore"];
  for (const id of dims) assert.match(get(id).textContent,/^\d+\/100$/,"compatibility score renders for "+id);
  for (const id of ["compatNamesText","compatZodiacText","compatLoveText","compatFamilyText","compatWorkText","compatHomeText"]) {
    assert.ok(get(id).textContent.length > 10,"compatibility interpretation renders for "+id);
  }
  const originalSummary = get("compatSignPair").textContent;
  const initialNameExplanation = get("compatNamesText").textContent;
  get("compatNameB").value = "Мария";
  get("compatBirthB").value = "1988-02-12";
  get("compatibilityForm").listeners.submit({preventDefault() {}});
  assert.notEqual(get("compatSignPair").textContent,originalSummary,"changing a partner updates the compatibility result");
  assert.notEqual(get("compatNamesText").textContent,initialNameExplanation,"name analysis responds to a different name");
  assert.ok(get("compatOverallScore").textContent.endsWith("/100"),"overall compatibility index is labelled as a symbolic score");
  const scoreIds = [...dims];
  const scoresBeforeSwap = scoreIds.map((id) => get(id).textContent);
  const a = {name:get("compatNameA").value, birth:get("compatBirthA").value, gender:get("compatGenderA").value};
  const b = {name:get("compatNameB").value, birth:get("compatBirthB").value, gender:get("compatGenderB").value};
  get("compatNameA").value = b.name;
  get("compatBirthA").value = b.birth;
  get("compatGenderA").value = b.gender;
  get("compatNameB").value = a.name;
  get("compatBirthB").value = a.birth;
  get("compatGenderB").value = a.gender;
  get("compatibilityForm").listeners.submit({preventDefault() {}});
  assert.deepEqual(scoreIds.map((id) => get(id).textContent),scoresBeforeSwap,"pair compatibility scores are symmetric when participant order is swapped");
  assert.ok(get("compatSignPair").textContent.includes("женщина"),"participant gender is shown as a label");

  console.log("PASS: ephemeris loads; forecast periods and alternate readings vary; basic compatibility is symmetric and updates for a different partner.");
})().catch((error) => { console.error(error); process.exitCode = 1; });

const html=fs.readFileSync("index.html","utf8");
assert.ok(!html.includes("zodiac-option"));
for (const [,id] of appSource.matchAll(/\$\("([A-Za-z0-9]+)"\)/g)) assert.ok(html.includes('id="'+id+'"'),id);
for (const [,path] of html.matchAll(/(?:src|href)="((?:assets\/|style\.css|script\.js)[^"?]+)/g)) assert.ok(fs.existsSync(path),path);

// Expose private functions only inside this test VM.
function moduleUnderTest(path, exports) {
  const src=fs.readFileSync(path,"utf8");
  const ctx={window:{}};
  vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, "window.test={"+exports+"};})();"),ctx);
  return ctx.window.test;
}
const tarot=moduleUnderTest("assets/tarot.js","cards,draw");
assert.equal(new Set(tarot.cards.map(row=>row[0])).size,78);
for(const card of tarot.cards) assert.ok(card.length===4 && card.every(Boolean));
for(let i=0;i<1000;i++){
  const group=tarot.draw();
  assert.equal(group.length,3);
  assert.equal(new Set(group).size,3);
  assert.ok(group.every(k=>!!tarot.cards[k]));
}
const palm=moduleUnderTest("assets/palm.js","scan,form");
const pixels=new Uint8ClampedArray(256*256*4).fill(210);
assert.ok(palm.scan(pixels,"auto").every(x=>!x));
function drawLine(x,y) {
  const i=4*(Math.round(x)+Math.round(y)*256);
  pixels.fill(50,i,i+3);
}
for (let t=0;t<=1;t+=.001) {
  drawLine(81+139*t,45+12*t+4*t*(1-t)*18);
  drawLine(49+155*t,92+44*t);
  drawLine(63+20*t+4*t*(1-t)*35,85+123*t);
}
const found=palm.scan(pixels,"auto");
assert.equal(found.filter(Boolean).length,3);
assert.equal(palm.form(found[0],0),2);
console.log("PASS: screen IDs and assets, 78 tarot cards, three distinct draws, blank image and three synthetic palm lines.");
