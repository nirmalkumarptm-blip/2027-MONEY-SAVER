(() => {
  "use strict";
  const KEY = "moneySaver2027_v1";
  const $ = id => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  const money = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(n) || 0);
  const fresh = () => ({ target: 0, theme: "dark", transactions: [], challengeDays: [], challengeWeeks: [] });
  let state = load();
  let toastTimer;
  function load() {
    try {
      const v=JSON.parse(localStorage.getItem(KEY));
      if(!v||!Array.isArray(v.transactions))return fresh();
      const data={...fresh(),...v};
      data.challengeWeeks=Array.isArray(data.challengeWeeks)?data.challengeWeeks:[];
      data.challengeDays=Array.isArray(data.challengeDays)?data.challengeDays:[];
      const keep=[];
      data.transactions.forEach(t=>{
        const weekly=t.category==="52 Weeks Challenge"&&(t.note||"").startsWith("Week ");
        const daily=t.category==="100 Days Challenge"&&(t.note||"")==="100 Days Challenge";
        if(weekly){
          const week=Number((t.note||"").slice(5))-1;
          const index=data.challengeWeeks.findIndex(x=>(typeof x==="number"?x:x.week)===week);
          const entry={week,amount:Number(t.amount)||0,date:t.date};
          if(index>=0)data.challengeWeeks[index]=entry;else data.challengeWeeks.push(entry);
        }else if(daily){
          const index=data.challengeDays.findIndex(x=>(typeof x==="string"?x:x.date)===t.date);
          const entry={date:t.date,amount:Number(t.amount)||0};
          if(index>=0)data.challengeDays[index]=entry;else data.challengeDays.push(entry);
        }else keep.push(t);
      });
      data.transactions=keep;
      localStorage.setItem(KEY,JSON.stringify(data));
      return data;
    }catch{return fresh();}
  }
  function persist() { localStorage.setItem(KEY, JSON.stringify(state)); render(); }
  function notify(msg) { const el = $("toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400); }
  function totals(list = state.transactions) { return list.reduce((a, t) => { if (t.type === "deposit") a.in += t.amount; else a.out += t.amount; return a; }, { in: 0, out: 0 }); }
  function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])); }
  function render() {
    const sums = totals(), balance = sums.in - sums.out, year = new Date().getFullYear();
    $("balance").textContent = money(balance); $("deposited").textContent = money(sums.in); $("withdrawn").textContent = money(sums.out);
    $("targetAmount").textContent = money(state.target); $("targetCaption").textContent = state.target ? "Your 2027 goal" : "Set your yearly target";
    const pct = state.target > 0 ? Math.min(100, Math.round(sums.in / state.target * 100)) : 0;
    $("progressPercent").textContent = pct + "%"; $("progressRing").style.background = `conic-gradient(var(--green) ${pct * 3.6}deg, var(--panel2) 0deg)`;
    $("progressSaved").textContent = money(sums.in) + " saved"; $("progressRemaining").textContent = state.target ? money(Math.max(0, state.target - sums.in)) + " to reach your target" : "Set a target to begin tracking.";
    $("progressBar").style.width = pct + "%";
    const month = today().slice(0, 7), monthDeposits = state.transactions.filter(t => t.type === "deposit" && t.date.slice(0, 7) === month);
    const monthTotal = monthDeposits.reduce((s,t) => s+t.amount,0); $("monthSaved").textContent = money(monthTotal); $("monthCount").textContent = monthDeposits.length;
    $("dailyAverage").textContent = money(monthTotal / Math.max(1, new Date().getDate()));
    $("recentList").innerHTML = renderRows(state.transactions.slice().sort(sortNewest).slice(0,5));
    $("transactionList").innerHTML = renderRows(filteredTransactions());
    $("reportDeposits").textContent = money(state.transactions.filter(t=>t.type==="deposit" && t.date.startsWith(String(year))).reduce((s,t)=>s+t.amount,0));
    $("reportWithdrawals").textContent = money(state.transactions.filter(t=>t.type==="withdrawal" && t.date.startsWith(String(year))).reduce((s,t)=>s+t.amount,0));
    $("reportNet").textContent = money(balance); $("reportCount").textContent = state.transactions.length;
    $("targetInput").value = state.target || "";
    const weeklyEntries=state.challengeWeeks||[],dailyEntries=state.challengeDays||[];
    const weeklyTotal=weeklyEntries.reduce((s,x)=>s+(typeof x==="object"?Number(x.amount)||0:0),0),dailyTotal=dailyEntries.reduce((s,x)=>s+(typeof x==="object"?Number(x.amount)||0:0),0);
    $("weeklyStatus").textContent=weeklyEntries.length+" of 52 weeks recorded · Challenge total "+money(weeklyTotal)+" (not added to balance)";
    $("dailyStatus").textContent=dailyEntries.length+" of 100 days recorded · Challenge total "+money(dailyTotal)+" (not added to balance)";
    renderChart();
    document.body.classList.toggle("light", state.theme === "light");
    $("themeBtn").textContent = state.theme === "light" ? "☾" : "☼";
  }
  function sortNewest(a,b) { return (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0); }
  function renderRows(list) {
    if (!list.length) return '<div class="empty-state">No transactions yet. Add your first savings entry.</div>';
    return list.map(t => `<div class="transaction-item"><div class="transaction-symbol">${t.type === "deposit" ? "↓" : "↑"}</div><div class="transaction-main"><strong>${escapeHtml(t.category || "Transaction")}</strong><small>${escapeHtml(t.date)} · ${escapeHtml(t.note || t.type)}</small></div><div class="transaction-amount ${t.type}">${t.type === "deposit" ? "+" : "−"}${money(t.amount)}</div><button class="delete-transaction" data-delete="${escapeHtml(t.id)}" aria-label="Delete transaction" title="Delete transaction">×</button></div>`).join("");
  }
  function filteredTransactions() {
    const q = ($("searchTransactions")?.value || "").toLowerCase(), type = $("filterType")?.value || "all";
    return state.transactions.slice().sort(sortNewest).filter(t => (type === "all" || t.type === type) && [t.category,t.note,t.date].join(" ").toLowerCase().includes(q));
  }
  function renderChart() {
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], year = new Date().getFullYear();
    const vals = months.map((_,i)=>state.transactions.filter(t=>t.type==="deposit" && t.date.startsWith(year+"-"+String(i+1).padStart(2,"0"))).reduce((s,t)=>s+t.amount,0));
    const max = Math.max(1,...vals);
    $("monthlyChart").innerHTML = vals.map((v,i)=>`<div class="bar-col"><b>${v ? money(v).replace("₹","₹") : ""}</b><div class="bar" style="height:${Math.max(3,v/max*100)}%"></div><small>${months[i]}</small></div>`).join("");
  }
  function showView(name) {
    document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
    document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
    const labels = {dashboard:"Dashboard",transactions:"Transactions",challenges:"Challenges",reports:"Reports",settings:"Settings & Backup"};
    $("pageTitle").textContent = labels[name] || "Dashboard"; $("sidebar").classList.remove("open");
  }
  function openEntry(type = "deposit", category = "Daily savings") {
    $("entryType").value = type; $("entryCategory").value = category; $("entryDate").value = today(); $("entryAmount").value = ""; $("entryNote").value = ""; $("formError").textContent = ""; $("entryDialog").showModal();
  }
  function addTransaction(type, amount, category, date, note) {
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount greater than zero.");
    const sums = totals(), balance = sums.in - sums.out;
    if (type === "withdrawal" && amount > balance) throw new Error("Withdrawal cannot be more than your available balance.");
    state.transactions.push({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random())), type, amount, category, date, note, createdAt: Date.now() });
    persist();
  }
  document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
  $("todayLabel").textContent = new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).toUpperCase();
  $("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  $("themeBtn").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";persist();});
  $("quickAdd").addEventListener("click",()=>openEntry()); $("addTransaction").addEventListener("click",()=>openEntry());
  $("saveEntry").addEventListener("click",e=>{
    e.preventDefault();
    try { addTransaction($("entryType").value,Number($("entryAmount").value),$("entryCategory").value,$("entryDate").value,$("entryNote").value.trim()); $("entryDialog").close(); notify("Transaction saved."); }
    catch(err) {$("formError").textContent=err.message;}
  });
  $("saveTarget").addEventListener("click",()=>{const v=Number($("targetInput").value);if(!Number.isFinite(v)||v<0){notify("Enter a valid target.");return;}state.target=v;persist();notify("Savings target updated.");});
  $("searchTransactions").addEventListener("input",()=>{$("transactionList").innerHTML=renderRows(filteredTransactions());});
  $("filterType").addEventListener("change",()=>{$("transactionList").innerHTML=renderRows(filteredTransactions());});
  $("weeklySave").addEventListener("click",()=>{
    const amount=Number($("weeklyAmount").value),now=new Date(),start=new Date(now.getFullYear(),0,1),week=Math.floor((now-start)/604800000);
    const done=(state.challengeWeeks||[]).some(x=>(typeof x==="number"?x:x.week)===week);
    if(done){notify("This week already recorded.");return;}
    if(!Number.isFinite(amount)||amount<=0){notify("Enter a valid weekly challenge amount.");return;}
    state.challengeWeeks.push({week,amount,date:today()});persist();notify("Weekly challenge recorded separately. Add a deposit only when you actually save the money.");
  });
  $("dailySave").addEventListener("click",()=>{
    const amount=Number($("dailyAmount").value),done=(state.challengeDays||[]).some(x=>(typeof x==="string"?x:x.date)===today());
    if(done){notify("Today already recorded.");return;}
    if(!Number.isFinite(amount)||amount<=0){notify("Enter a valid daily challenge amount.");return;}
    state.challengeDays.push({date:today(),amount});persist();notify("Daily challenge recorded separately. Add a deposit only when you actually save the money.");
  });
  $("backupBtn").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="money-saver-2027-backup.json";a.click();URL.revokeObjectURL(url);notify("Backup downloaded.");});
  $("restoreInput").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||!Array.isArray(data.transactions)||typeof data.target!=="number")throw new Error();if(!confirm("Replace current app data with this backup?"))return;state={...fresh(),...data};persist();notify("Backup restored.");}catch{notify("That backup file is not valid.");}e.target.value="";});
  $("clearData").addEventListener("click",()=>{if(confirm("Delete all savings transactions, target and challenge progress? This cannot be undone unless you have a backup.")){state=fresh();persist();notify("App data deleted.");}});
  $("exportPdf").addEventListener("click",()=>{showView("reports");window.print();});
  [$("transactionList"),$("recentList")].forEach(container=>container.addEventListener("click",e=>{const btn=e.target.closest("[data-delete]");if(!btn)return;const id=btn.dataset.delete,item=state.transactions.find(t=>t.id===id);if(!item)return;if(confirm("Delete this "+item.type+" of "+money(item.amount)+"? Your balance and reports will be updated.")){state.transactions=state.transactions.filter(t=>t.id!==id);persist();notify("Transaction deleted.");}}));
  if("serviceWorker" in navigator && location.protocol.startsWith("http")) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  render();
})();