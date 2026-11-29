/* ============================================================ LOKOS READINESS & EXPORT */
function viewLokos(){
  let html = `<div class="section-title"><h2>LokOS Data Readiness & Export</h2></div>`;
  html += `<div class="msg info">This app does not connect to any LokOS API — no official DAY-NRLM/LokOS API is assumed here. It prepares a validated, correctly formatted export (CSV) that can be submitted through whatever official upload mechanism your SRLM/DAY-NRLM authorises. Field names are configurable below if your state's format differs.</div>`;
  const issues = runDataQuality();
  const red = issues.filter(i=>i.sev==='red').length;
  const status = red>0 ? 'RED — Upload Not Permitted' : (issues.length ? 'AMBER — Correction Recommended' : 'GREEN — Ready for Export');
  const cls = red>0?'red':(issues.length?'amber':'green');
  html += `<div class="card"><span class="dot ${cls}"></span><b>${status}</b></div>`;
  html += `<div class="card"><h3>Validated Export</h3><p class="hint">Runs the Data Quality Check first — critical (red) issues must be acknowledged with an override before export, so invalid data is never exported unknowingly.</p>
    <div class="row">
      <button class="btn secondary" onclick="generateLokOSExport('members')">Export Members</button>
      <button class="btn secondary" onclick="generateLokOSExport('savings')">Export Savings</button>
      <button class="btn secondary" onclick="generateLokOSExport('loans')">Export Loans</button>
      <button class="btn secondary" onclick="generateLokOSExport('transactions')">Export Transactions</button>
      <button class="btn secondary" onclick="generateLokOSExport('cif')">Export CIF</button>
    </div>
  </div>`;
  html += `<div class="card"><h3>Reconciliation vs Local Accounting Records</h3>${tbl(['Item','SHG Accounting Records'],[
    ['Active Members', activeMembers().length],
    ['Total Savings', rupee(activeMembers().reduce((s,m)=>s+memberSavingsBalance(m.id),0))],
    ['Loans Outstanding', rupee(DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0))],
    ['CIF Outstanding', rupee(cifOutstanding())]
  ])}<div class="hint" style="margin-top:8px">These figures are the single source of truth — the same numbers that appear in every other module and export.</div></div>`;
  html += `<div class="card"><h3>LokOS Field Mapping</h3><p class="hint">Administrator-configurable: change the LokOS-side field name if your SRLM's format differs. This only relabels export headers — the underlying accounting engine never changes.</p>`;
  Object.keys(DB.lokosMapping).forEach(kind=>{
    html += `<h4 style="margin-top:10px;text-transform:capitalize">${esc(kind)}</h4>${tbl(['Internal Field','LokOS Field Name','Mandatory'],
      DB.lokosMapping[kind].map((f,i)=>[esc(f.internal),
        `<input value="${esc(f.lokos)}" style="width:160px" onchange="updateLokosMapping('${kind}',${i},this.value)">`,
        `<input type="checkbox" ${f.mandatory?'checked':''} disabled>`]))}`;
  });
  html += `</div>`;
  return html;
}
function updateLokosMapping(kind, idx, val){
  if(DB.lokosMapping[kind] && DB.lokosMapping[kind][idx]){ DB.lokosMapping[kind][idx].lokos = val; saveDB(); }
}

/* ============================================================ MICRO CREDIT PLAN (MCP) */
// A Micro Credit Plan is the member-wise credit-need assessment an SHG prepares in its own
// meeting — purpose, priority and proposed amount each member wants to borrow for the ensuing
// period — consolidated into the SHG's total credit demand for bank credit-linkage (and, at a
// VO/CLF, rolled up further). This is a locally structured planning tool following common
// DAY-NRLM MCP practice, not one single fixed government proforma. Existing loan outstanding and
// savings balance are auto-filled from the same central functions used everywhere else in the
// app; only the proposed purpose/activity/amount/priority needs entering by the SHG.
let MCP_UI = null;
function mcpUI(){
  if(!MCP_UI){
    const from = todayStr();
    const toD = new Date(from+'T00:00:00'); toD.setFullYear(toD.getFullYear()+1);
    MCP_UI = { from, to: toD.toISOString().slice(0,10), rows:{} };
  }
  return MCP_UI;
}
function mcpRow(memberId){
  const u = mcpUI();
  if(!u.rows[memberId]) u.rows[memberId] = { activity:'Farm & Allied', purpose:'', amount:0, priority:0, term:24,
    annualIncome:0, annualExpenditure:0, instalment:0 };
  return u.rows[memberId];
}
function updateMcpField(field,val){ mcpUI()[field] = val; render(); }
const MCP_NUMERIC_FIELDS = ['amount','term','priority','annualIncome','annualExpenditure','instalment'];
function updateMcpRow(memberId, field, val){
  const r = mcpRow(memberId);
  r[field] = MCP_NUMERIC_FIELDS.includes(field) ? (parseFloat(val)||0) : val;
  render();
}
const MCP_ACTIVITIES = ['Farm & Allied','Non-Farm/Micro-Enterprise','Consumption/Emergency','Housing','Education','Health','Livestock','Other'];
// Proposed Instalment is what the member expects to pay per month toward this proposed loan; the
// yearly repayment obligation (instalment × 12) is weighed against the activity's own projected
// yearly income and expenditure to give a Surplus/(Deficit) — the standard repayment-capacity
// check behind a Micro Credit Plan, mirroring loan-appraisal practice elsewhere in this app.
function computeMCP(){
  const u = mcpUI();
  const rows = activeMembers().map(m=>{
    const r = mcpRow(m.id);
    const annualIncome = r.annualIncome||0, annualExpenditure = r.annualExpenditure||0, instalment = r.instalment||0;
    const annualInstalment = Math.round(instalment*12*100)/100;
    const surplus = Math.round((annualIncome-annualExpenditure-annualInstalment)*100)/100;
    return { memberId:m.id, name:m.name, gender:m.gender||'Female', relation:m.relation||'W/o', fatherHusband:m.fatherHusband||'', savingsBalance: memberSavingsBalance(m.id),
      activity:r.activity, purpose:r.purpose, priority:r.priority||0, amount:r.amount||0, term:r.term||0,
      annualIncome, annualExpenditure, instalment, annualInstalment, surplus };
  });
  const total = Math.round(rows.reduce((s,r)=>s+r.amount,0)*100)/100;
  const totalAnnualIncome = Math.round(rows.reduce((s,r)=>s+r.annualIncome,0)*100)/100;
  const totalAnnualExpenditure = Math.round(rows.reduce((s,r)=>s+r.annualExpenditure,0)*100)/100;
  const totalSurplus = Math.round(rows.reduce((s,r)=>s+r.surplus,0)*100)/100;
  const corpus = calculateCorpus();
  return { from:u.from, to:u.to, rows, total, totalAnnualIncome, totalAnnualExpenditure, totalSurplus, corpus };
}
function saveMCP(){
  const g = computeMCP();
  if(!g.rows.length){ flash('error','Add at least one member before saving a Micro Credit Plan.'); render(); return; }
  const id = nextId('MCP');
  DB.mcp.history.push({ id, from:g.from, to:g.to, total:g.total, totalAnnualIncome:g.totalAnnualIncome, totalAnnualExpenditure:g.totalAnnualExpenditure, totalSurplus:g.totalSurplus, savedAt: nowStamp(), savedBy: DB.settings.currentUserName,
    rows: g.rows.map(r=>({memberId:r.memberId, name:r.name, activity:r.activity, purpose:r.purpose, priority:r.priority, amount:r.amount, term:r.term, gender:r.gender, relation:r.relation, fatherHusband:r.fatherHusband, savingsBalance:r.savingsBalance,
      annualIncome:r.annualIncome, annualExpenditure:r.annualExpenditure, instalment:r.instalment, annualInstalment:r.annualInstalment, surplus:r.surplus})) });
  saveDB();
  logAudit('MCP_SAVED', 'Micro Credit Plan '+id+' ('+g.from+' to '+g.to+'): total credit demand '+rupee(g.total));
  flash('ok','Micro Credit Plan saved to history.');
  render();
}
function viewMCP(){
  const u = mcpUI();
  const g = computeMCP();
  let html = `<div class="section-title no-print"><h2>Micro Credit Plan (MCP)</h2></div>`;
  html += `<div class="msg info no-print">Member-wise credit requirement identified in the SHG's own meeting — purpose, priority and proposed amount for the ensuing period — consolidated here into the SHG's total credit demand for bank linkage. This is a locally structured planning tool following common DAY-NRLM MCP practice, not one single fixed government proforma; existing loan outstanding and savings balance are auto-filled from your records.</div>`;
  html += `<div class="card no-print"><div class="row">
    <div class="field"><label>Plan Period From</label><input type="date" value="${u.from}" onchange="updateMcpField('from', this.value)"></div>
    <div class="field"><label>Plan Period To</label><input type="date" value="${u.to}" onchange="updateMcpField('to', this.value)"></div>
  </div></div>`;
  html += `<div class="printhead"><h2>${esc(DB.profile.name||'SHG')}</h2><p>Micro Credit Plan — ${fmtDate(g.from)} to ${fmtDate(g.to)}</p></div>`;

  if(!g.rows.length){ html += `<div class="card"><div class="empty">No active members yet.</div></div>`; return html; }

  html += `<div class="card"><div class="tablewrap"><table><thead><tr>
      <th>Member</th><th>M/F</th><th>${'D/o - W/o'}</th><th>Savings Balance</th><th>Activity</th><th>Purpose</th><th>Priority</th><th>Proposed Amount ₹</th><th>Term (months)</th>
      <th>Yearly Income ₹ (Proposed Activity)</th><th>Yearly Expenditure ₹ (Proposed Activity)</th><th>Proposed Instalment ₹/month</th><th>Surplus/(Deficit) ₹/year</th>
    </tr></thead><tbody>
    ${g.rows.map(r=>`<tr>
      <td>${esc(r.name)}</td>
      <td>${r.gender==='Male'?'M':'F'}</td>
      <td>${esc(r.relation||'W/o')} ${esc(r.fatherHusband||'—')}</td>
      <td class="num">${rupee(r.savingsBalance)}</td>
      <td><select class="no-print" onchange="updateMcpRow('${r.memberId}','activity',this.value)">${MCP_ACTIVITIES.map(a=>`<option ${r.activity===a?'selected':''}>${a}</option>`).join('')}</select><span class="print-only">${esc(r.activity)}</span></td>
      <td><input class="no-print" value="${esc(r.purpose)}" style="width:160px" onchange="updateMcpRow('${r.memberId}','purpose',this.value)"><span class="print-only">${esc(r.purpose||'—')}</span></td>
      <td><input class="no-print" type="number" min="0" step="1" value="${r.priority}" style="width:60px" onchange="updateMcpRow('${r.memberId}','priority',this.value)"><span class="print-only">${r.priority}</span></td>
      <td><input class="no-print" type="number" min="0" step="500" value="${r.amount}" style="width:100px" onchange="updateMcpRow('${r.memberId}','amount',this.value)"><span class="print-only">${rupee(r.amount)}</span></td>
      <td><input class="no-print" type="number" min="0" step="1" value="${r.term}" style="width:70px" onchange="updateMcpRow('${r.memberId}','term',this.value)"><span class="print-only">${r.term}</span></td>
      <td><input class="no-print" type="number" min="0" step="500" value="${r.annualIncome}" style="width:110px" onchange="updateMcpRow('${r.memberId}','annualIncome',this.value)"><span class="print-only">${rupee(r.annualIncome)}</span></td>
      <td><input class="no-print" type="number" min="0" step="500" value="${r.annualExpenditure}" style="width:110px" onchange="updateMcpRow('${r.memberId}','annualExpenditure',this.value)"><span class="print-only">${rupee(r.annualExpenditure)}</span></td>
      <td><input class="no-print" type="number" min="0" step="100" value="${r.instalment}" style="width:100px" onchange="updateMcpRow('${r.memberId}','instalment',this.value)"><span class="print-only">${rupee(r.instalment)}</span></td>
      <td class="num">${r.surplus<0?badge('('+rupee(Math.abs(r.surplus))+')','red'):rupee(r.surplus)}</td>
    </tr>`).join('')}
    <tr><td colspan="7"><b>Total</b></td><td class="num"><b>${rupee(g.total)}</b></td><td></td><td class="num"><b>${rupee(g.totalAnnualIncome)}</b></td><td class="num"><b>${rupee(g.totalAnnualExpenditure)}</b></td><td></td><td class="num"><b>${g.totalSurplus<0?('('+rupee(Math.abs(g.totalSurplus))+')'):rupee(g.totalSurplus)}</b></td></tr>
    </tbody></table></div>
    <p class="hint no-print" style="margin-top:8px">Surplus/(Deficit) = Yearly Income − Yearly Expenditure − (Proposed Instalment × 12) for that member's proposed activity — a quick repayment-capacity check, same idea as a loan appraisal. A bracketed figure in red is a projected deficit: the proposed instalment may be too high for what the activity is expected to yield, so review the amount/term before finalising.</p>
  </div>`;

  html += `<div class="card"><h3>Reference</h3><div class="grid cols2">
      ${stat('Total Corpus (excl. CIF/borrowings)', rupee(g.corpus.total))}
      ${stat('Total Proposed Credit Demand (this MCP)', rupee(g.total))}
    </div>
    <p class="hint no-print" style="margin-top:8px">Compare this demand against the SHG's dose-wise indicative bank eligibility on Bank Loan Application — <a style="cursor:pointer" onclick="go('bankapp')">open Bank Loan Application →</a></p>
  </div>`;

  html += `<div class="card no-print"><button class="btn" onclick="saveMCP()">Save this Micro Credit Plan to History</button> <button class="btn secondary" onclick="window.print()">🖨 Print</button></div>`;

  const hist = (DB.mcp.history||[]).slice().reverse();
  html += `<div class="card no-print"><h3>Micro Credit Plan History</h3>`;
  html += hist.length ? tbl(['Saved On','Period','Members Covered','Total Demand',''], hist.map(h=>[fmtDate((h.savedAt||'').slice(0,10)), fmtDate(h.from)+' to '+fmtDate(h.to), h.rows.length, rupee(h.total),
    `<a style="cursor:pointer" onclick="viewMCPHistoryEntry('${h.id}')">View</a>`])) : `<div class="empty">No Micro Credit Plan saved yet.</div>`;
  html += `</div>`;
  return html;
}
function viewMCPHistoryEntry(id){
  const h = DB.mcp.history.find(x=>x.id===id);
  if(!h) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Micro Credit Plan — ${fmtDate(h.from)} to ${fmtDate(h.to)}</h3>
    <p class="hint">Saved ${fmtDate((h.savedAt||'').slice(0,10))} by ${esc(h.savedBy||'—')}</p>
    ${tbl(['Member','M/F','D/o - W/o','Activity','Purpose','Priority','Amount','Term (months)','Yearly Income','Yearly Expenditure','Instalment/month','Surplus/(Deficit)/yr'],
      h.rows.map(r=>[esc(r.name), (r.gender==='Male'?'M':'F'), esc((r.relation||'W/o')+' '+(r.fatherHusband||'—')), esc(r.activity), esc(r.purpose||'—'), r.priority, rightCell(rupee(r.amount)), r.term,
        rightCell(rupee(r.annualIncome||0)), rightCell(rupee(r.annualExpenditure||0)), rightCell(rupee(r.instalment||0)),
        rightCell((r.surplus||0)<0?('('+rupee(Math.abs(r.surplus))+')'):rupee(r.surplus||0))]))}
    <p style="margin-top:8px"><b>Total Credit Demand: ${rupee(h.total)}</b>${h.totalSurplus!=null?(' · Total Surplus/(Deficit): '+((h.totalSurplus<0)?('('+rupee(Math.abs(h.totalSurplus))+')'):rupee(h.totalSurplus))):''}</p>`);
}

/* ============================================================ BANK LOAN APPLICATION (CCL / Term Loan) */
// Drafts a bank loan application for progressive SHG-Bank credit linkage ("doses"). The
// eligible-amount formula (corpus × a configurable multiple, subject to a floor) is a locally
// editable default reflecting common DAY-NRLM SHG-Bank Linkage practice — it is NOT an
// official RBI/NABARD figure fixed in this app. The generated letter is always a DRAFT for the
// SHG's own review; it must be checked against the bank's and SRLM's current requirements
// before signature and submission.
function calculateDoseEligibility(dose, corpusTotal){
  const cfg = DB.loanDoseEligibility.find(d=>d.dose===dose) || DB.loanDoseEligibility[DB.loanDoseEligibility.length-1];
  const byMultiple = cfg.multiplier>0 ? Math.round(corpusTotal*cfg.multiplier) : 0;
  const eligible = Math.max(cfg.minAmount, byMultiple);
  return { cfg, byMultiple, eligible: Math.ceil(eligible/1000)*1000 };
}
function viewBankLoanApplication(){
  const corpus = calculateCorpus();
  let html = `<div class="section-title"><h2>Bank Loan Application (CCL / Term Loan)</h2></div>`;
  html += `<div class="msg info">This drafts a loan application letter for progressive SHG-Bank credit linkage. The dose-wise eligibility multiples below are a <b>configurable local default</b> reflecting common DAY-NRLM SHG-Bank Linkage practice — not an official RBI/NABARD figure fixed by this app. Verify current norms with your bank and SRLM, and adjust the table below if needed.</div>`;
  {
    const mcpLatest = (DB.mcp.history||[]).slice().reverse()[0];
    if(mcpLatest){
      html += `<div class="card"><h3>Latest Micro Credit Plan</h3><div class="grid cols3">
        ${stat('Period', fmtDate(mcpLatest.from)+' to '+fmtDate(mcpLatest.to))}
        ${stat('Members Covered', mcpLatest.rows.length)}
        ${stat('Total Credit Demand', rupee(mcpLatest.total))}
      </div><p class="hint" style="margin-top:6px"><a style="cursor:pointer" onclick="go('mcp')">Open Micro Credit Plan →</a></p></div>`;
    } else {
      html += `<div class="msg info">No Micro Credit Plan saved yet. <a style="cursor:pointer" onclick="go('mcp')">Prepare one</a> to consolidate member-wise credit needs before applying.</div>`;
    }
  }
  html += `<div class="card"><h3>Current Corpus</h3><div class="grid cols4">
    ${stat('Member Savings', rupee(corpus.savings))}
    ${stat('Capital Fund', rupee(corpus.capitalFund))}
    ${stat('Revolving Fund', rupee(corpus.revolvingFund))}
    ${stat('Total Corpus (excl. CIF/borrowings)', rupee(corpus.total))}
  </div>
  <p class="hint" style="margin-top:6px">CIF (${rupee(corpus.cif)}) is a borrowed fund and is excluded from Corpus here — see the dedicated Corpus screen for the full breakdown and the Total Assets − Borrowings cross-check.</p>
  </div>`;
  html += `<div class="card"><h3>Dose-wise Eligibility (Configurable)</h3>${tbl(['Dose','Label','Multiple of Corpus','Minimum Amount','Indicative Eligible Amount'],
    DB.loanDoseEligibility.map((d,i)=>{
      const calc = calculateDoseEligibility(d.dose, corpus.total);
      return [d.dose, `<input value="${esc(d.label)}" style="width:160px" onchange="updateDoseEligibility(${i},'label',this.value)">`,
        `<input type="number" min="0" step="0.5" value="${d.multiplier}" style="width:70px" onchange="updateDoseEligibility(${i},'multiplier',this.value)">×`,
        `<input type="number" min="0" step="1000" value="${d.minAmount}" style="width:100px" onchange="updateDoseEligibility(${i},'minAmount',this.value)">`,
        rightCell('<b>'+rupee(calc.eligible)+'</b>')];
    }))}
  </div>`;

  html += `<div class="card"><h3>Draft Application</h3>
  <form onsubmit="return generateLoanApplication(event)">
    <div class="row">
      <div class="field"><label>Facility Type *</label><select name="loanType"><option value="CCL">Cash Credit Limit (CCL)</option><option value="Term Loan">Term Loan</option></select></div>
      <div class="field"><label>Dose / Cycle *</label><select name="dose" onchange="updateEligiblePreview(this.value)">${DB.loanDoseEligibility.map(d=>`<option value="${d.dose}">${esc(d.label)}</option>`).join('')}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Eligible Amount (indicative) ₹</label><div class="num" id="eligiblePreview" style="padding-top:8px;font-weight:600">${rupee(calculateDoseEligibility(DB.loanDoseEligibility[0].dose, corpus.total).eligible)}</div></div>
      <div class="field"><label>Amount Applied For ₹ *</label><input type="number" min="1" step="1000" name="requestedAmount" value="${calculateDoseEligibility(DB.loanDoseEligibility[0].dose, corpus.total).eligible}" required></div>
      <div class="field"><label>Proposed Repayment Period (months, for Term Loan)</label><input type="number" min="1" step="1" name="repaymentPeriod" value="36"></div>
    </div>
    <div class="field"><label>Purpose / Micro Credit Plan Summary *</label><textarea name="purpose" rows="3" required placeholder="e.g. On-lending to members for agriculture inputs, petty business working capital, and livelihood activities as per the SHG's Micro Credit Plan"></textarea></div>
    <div class="row">
      <div class="field"><label>Bank Account</label><select name="bankAccount">${(DB.profile.banks||[]).length ? DB.profile.banks.map(b=>`<option value="${esc(b.bank+' - '+b.branch+' - '+b.accno)}">${esc(b.bank)} — ${esc(b.branch)} — ${esc(b.accno)}</option>`).join('') : `<option value="">— add a bank account in SHG Profile first —</option>`}</select></div>
      <div class="field"><label>Application Date</label><input type="date" name="appDate" value="${todayStr()}"></div>
    </div>
    <button class="btn" type="submit">Generate Draft Application</button>
  </form></div>`;
  if(window.__loanAppText){
    html += `<div class="card"><h3>Draft Letter</h3>
      <textarea readonly style="width:100%;height:420px;font-family:var(--mono);font-size:12.5px">${esc(window.__loanAppText)}</textarea>
      <div class="row" style="margin-top:8px">
        <button class="btn secondary" onclick="shareLoanApplication()">Share</button>
        <button class="btn secondary" onclick="downloadLoanApplication()">Download (.txt)</button>
      </div>
      <p class="hint" style="margin-top:6px">This is a DRAFT for the SHG's internal review — check wording, enclosures and current bank/SRLM requirements before printing, signing and submitting.</p>
    </div>`;
  }
  return html;
}
function updateDoseEligibility(idx, field, val){
  const d = DB.loanDoseEligibility[idx]; if(!d) return;
  d[field] = (field==='label') ? val : (parseFloat(val)||0);
  saveDB(); render();
}
function updateEligiblePreview(doseVal){
  const corpus = calculateCorpus();
  const calc = calculateDoseEligibility(parseInt(doseVal), corpus.total);
  const el = document.getElementById('eligiblePreview');
  if(el) el.textContent = rupee(calc.eligible);
  const amtEl = document.querySelector('[name="requestedAmount"]');
  if(amtEl) amtEl.value = calc.eligible;
}
function generateLoanApplication(ev){
  ev.preventDefault(); const f = new FormData(ev.target);
  try{
    const loanType = f.get('loanType'), doseNum = parseInt(f.get('dose')), requestedAmount = parseFloat(f.get('requestedAmount'))||0;
    const repaymentPeriod = parseInt(f.get('repaymentPeriod'))||36, purpose = (f.get('purpose')||'').trim();
    const bankAccount = f.get('bankAccount')||'', appDate = f.get('appDate')||todayStr();
    if(requestedAmount<=0) throw new Error('Enter the amount applied for.');
    if(!purpose) throw new Error('Enter the purpose / Micro Credit Plan summary.');
    const corpus = calculateCorpus();
    const calc = calculateDoseEligibility(doseNum, corpus.total);
    const p = DB.profile;
    const activeCount = activeMembers().length;
    const activeLoans = DB.loans.filter(l=>l.status!=='Closed');
    const totalInternalLoaned = DB.loans.reduce((s,l)=>s+l.principal,0);
    const ym = monthKey(todayStr());
    const grade = computeGrading(ym);

    const lines = [];
    lines.push('DRAFT — FOR SHG INTERNAL REVIEW BEFORE SUBMISSION');
    lines.push('(Verify current eligibility norms, required enclosures and format with your bank branch and SRLM.)');
    lines.push('');
    lines.push(fmtDate(appDate));
    lines.push('');
    lines.push('To,');
    lines.push('The Branch Manager,');
    lines.push(bankAccount ? bankAccount.replace(/ - /g,'\n') : (p.banks[0] ? (p.banks[0].bank+'\n'+p.banks[0].branch) : '[Bank Name and Branch]'));
    lines.push('');
    lines.push('Subject: Application for Sanction of '+(loanType==='CCL'?'Cash Credit Limit (CCL)':'Term Loan')+' — '+calc.cfg.label+' — '+(p.name||'[SHG Name]')+(p.shgId?(' (SHG ID: '+p.shgId+')'):''));
    lines.push('');
    lines.push('Respected Sir/Madam,');
    lines.push('');
    lines.push('We, the office bearers of '+(p.name||'[SHG Name]')+', a Self Help Group formed on '+(p.formationDate?fmtDate(p.formationDate):'[formation date]')+' and functioning at '+[p.village,p.gp,p.block,p.district,p.state].filter(Boolean).join(', ')+(p.voClf?(' under '+p.voClf):'')+', respectfully submit this application for sanction of the above facility.');
    lines.push('');
    lines.push('1. GROUP PROFILE');
    lines.push('   SHG Name: '+(p.name||'—')+'   SHG ID: '+(p.shgId||'—'));
    lines.push('   Total Members: '+DB.members.length+'   Active Members: '+activeCount);
    lines.push('   Meeting Frequency: '+(p.meetingFrequency||'—')+'   Meetings Held (recorded): '+DB.meetings.length);
    lines.push('   Savings Bank Account: '+(p.banks[0] ? (p.banks[0].bank+', '+p.banks[0].branch+', A/c '+p.banks[0].accno+(p.banks[0].ifsc?(', IFSC '+p.banks[0].ifsc):'')) : '—'));
    lines.push('');
    lines.push('2. SAVINGS & CORPUS (as on '+fmtDate(todayStr())+')');
    lines.push('   Member Savings: '+rupee(corpus.savings));
    lines.push('   Capital Fund / General Fund: '+rupee(corpus.capitalFund));
    lines.push('   Community Investment Fund (CIF): '+rupee(corpus.cif));
    lines.push('   Total Corpus: '+rupee(corpus.total));
    lines.push('');
    lines.push('3. INTERNAL LENDING & FINANCIAL DISCIPLINE');
    lines.push('   Active Internal Loans: '+activeLoans.length+'   Cumulative Internal Loans Disbursed: '+rupee(totalInternalLoaned));
    lines.push('   Current Month Performance (configurable local indicators, not an official grade unless so configured):');
    grade.indicators.forEach(i=>lines.push('     - '+i.label+': '+i.value.toFixed(1)+'%'));
    lines.push('     - Data Quality Status: '+(grade.dqStatus==='green'?'Green (no issues)':(grade.dqStatus==='amber'?'Amber (minor issues)':'Red (critical issues — resolve before submission)')));
    lines.push('');
    lines.push('4. FACILITY REQUESTED');
    lines.push('   Type: '+(loanType==='CCL'?'Cash Credit Limit (CCL)':'Term Loan'));
    lines.push('   Dose / Cycle: '+calc.cfg.label);
    lines.push('   Indicative Eligibility (per locally configured norm — '+calc.cfg.multiplier+'x corpus, subject to a floor of '+rupee(calc.cfg.minAmount)+'): '+rupee(calc.eligible));
    lines.push('   Amount Applied For: '+rupee(requestedAmount));
    if(loanType==='Term Loan') lines.push('   Proposed Repayment Period: '+repaymentPeriod+' months');
    lines.push('   Purpose / Micro Credit Plan Summary: '+purpose);
    lines.push('');
    lines.push('5. UNDERTAKING');
    lines.push('   We undertake to utilise the sanctioned amount strictly as per the Micro Credit Plan stated above, maintain proper');
    lines.push('   books of account, repay the facility as per the terms agreed with the bank, and make our records available for');
    lines.push('   inspection by the bank, NRLM/SRLM officials, or auditors as required.');
    lines.push('');
    lines.push('6. ENCLOSURES (typical — confirm the current list with your branch)');
    lines.push('   (1) Certified copy of General Body Resolution authorising this loan application');
    lines.push('   (2) Updated Savings & Loan passbook / bank statement');
    lines.push('   (3) Copy of latest Meeting Minutes');
    lines.push('   (4) Micro Credit Plan / Business Plan');
    lines.push('   (5) KYC documents of office bearers');
    lines.push('   (6) Latest Balance Sheet and Income & Expenditure Account (see Financial Statements)');
    lines.push('');
    lines.push('We request you to kindly consider and sanction the above facility at the earliest.');
    lines.push('');
    lines.push('Thanking you,');
    lines.push('Yours faithfully,');
    lines.push('');
    lines.push('_____________________          _____________________          _____________________');
    lines.push((p.president||'President')+'                    '+(p.secretary||'Secretary')+'                    '+(p.treasurer||'Treasurer'));
    lines.push('President                              Secretary                              Treasurer/Bookkeeper');

    window.__loanAppText = lines.join('\n');
    logAudit('LOAN_APPLICATION_DRAFTED', loanType+' — '+calc.cfg.label+' — requested '+rupee(requestedAmount));
    flash('ok','Draft application generated below.');
    render();
  }catch(e){ flash('error', e.message); render(); }
  return false;
}
function shareLoanApplication(){
  shareText((DB.profile.name||'SHG')+' — Bank Loan Application (Draft)', window.__loanAppText||'Not generated yet.');
}
function downloadLoanApplication(){
  downloadFile('loan_application_draft_'+todayStr()+'.txt', window.__loanAppText||'', 'text/plain');
}

function toCSV(headers, rows){
  const esc2 = v => '"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  return headers.map(esc2).join(',')+'\n'+rows.map(r=>r.map(esc2).join(',')).join('\n');
}
function downloadFile(name, content, mime){
  const blob = new Blob([content], {type:mime||'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}
/* ---------------- Share ----------------
   Uses the device's native share sheet (WhatsApp, email, SMS, etc.) where available, so a
   report can go straight to a bank official, SRLM staff, or another Vitta Sakhi without first
   saving and re-attaching a file. Falls back gracefully where the browser doesn't support it. */
function shareText(title, text){
  if(typeof navigator!=='undefined' && navigator.share){
    navigator.share({title, text}).catch(()=>{}); // user cancelling the share sheet is not an error
    return;
  }
  if(typeof navigator!=='undefined' && navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(()=>{ flash('ok','Copied to clipboard — paste it into WhatsApp, email or SMS to share.'); render(); })
      .catch(()=>{ shareTextFallback(title,text); });
    return;
  }
  shareTextFallback(title,text);
}
function shareTextFallback(title,text){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>${esc(title)}</h3>
    <textarea readonly style="width:100%;height:260px;font-family:var(--mono);font-size:12.5px">${esc(text)}</textarea>
    <p class="hint" style="margin-top:6px">Select all and copy to share manually — this device/browser doesn't support one-tap sharing.</p>`);
}
function shareFile(filename, content, mime, title){
  try{
    if(typeof navigator!=='undefined' && navigator.canShare && typeof File!=='undefined'){
      const file = new File([content], filename, {type:mime||'text/plain'});
      if(navigator.canShare({files:[file]})){
        navigator.share({title:title||filename, files:[file]}).catch(()=>{});
        return;
      }
    }
  }catch(e){}
  downloadFile(filename, content, mime); // fallback: this device can't share a file directly, so save it instead
}
// WhatsApp click-to-chat and mailto: links — the only two dispatch mechanisms a backend-less,
// offline single-file app can use. Both open the member's own WhatsApp/email app with the message
// already filled in; ONE tap there is still needed to actually hit Send — there is no way for a
// page with no server to silently deliver a message to someone else's phone/inbox on its own.
// Indian mobile numbers are assumed 10 digits and given the +91 country code unless already
// prefixed with a country code (11+ digits).
function waLink(mobile, text){
  const digits = String(mobile||'').replace(/\D/g,'');
  if(!digits) return '';
  const withCountry = digits.length===10 ? '91'+digits : digits;
  return 'https://wa.me/'+withCountry+'?text='+encodeURIComponent(text);
}
function mailtoLink(email, subject, body){
  if(!email) return '';
  return 'mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
/* ============================================================ MONTHLY STATEMENTS (bulk Savings+Loan statements to every member) */
// Generates every active member's combined Savings+Loan statement in one go and gives a ready
// WhatsApp/Email link for each — the closest a client-only, offline app can get to "one click,
// send to all members": everything is prepared in a single click, but WhatsApp and email both
// require the SHG's own animator to tap Send once per member/channel from their own device/account
// (there is no bulk-messaging API available without a server, a paid WhatsApp Business account,
// and every member's prior opt-in — none of which exist here). A monthly reminder banner (see
// viewDashboard) nudges the animator to come back and do this on/after the 1st of each month.
/* ============================================================ MONTHLY MEMBER STATEMENTS
   Month-wise Savings & Loan Statement — printable SHG record.
   STRICT RULE: this section is a PRESENTATION and RECORD-KEEPING layer only. It never posts,
   alters or re-computes any accounting figure with its own formula. Every number is read from the
   same engine the Cash Book, Loan Register, Trial Balance and Financial Statements use:
   accountBalance()/ledgerMovement() with upToDate/fromDate/memberId/loanId filters,
   memberSavingsBalance(), loanOutstandingAsOf(), generateLoanSchedule(), memberDueInfos(),
   calculateCorpus(), generateTrialBalance()/allLedgerCodes(), computeBankRecon(), runDataQuality().
   A statement is generated strictly AS AT the selected period end (opening = balance at the day
   before the period starts), never from today's balances, so a closed month can be reproduced
   later even after newer transactions are entered. */
const MST_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function mstR2(x){ return Math.round((x||0)*100)/100; }
function mstDayBefore(d){ const dt=new Date(d+'T00:00:00Z'); dt.setUTCDate(dt.getUTCDate()-1); return dt.toISOString().slice(0,10); }
function mstMonthBounds(ym){ const [y,m]=ym.split('-').map(Number); const last=new Date(Date.UTC(y,m,0)).getUTCDate(); return {from:ym+'-01', to:ym+'-'+String(last).padStart(2,'0')}; }
function mstPrevMonthKey(d){ const [y,m]=d.slice(0,7).split('-').map(Number); return new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7); }
function mstMonthLabel(ym){ const [y,m]=ym.split('-').map(Number); return MST_MONTHS[m-1]+' '+y; }
function mstPeriodLabel(from,to){ const b=mstMonthBounds(from.slice(0,7)); return (from===b.from && to===b.to) ? mstMonthLabel(from.slice(0,7)) : fmtDate(from)+' – '+fmtDate(to); }
function mstValidDate(d){ return /^\d{4}-\d{2}-\d{2}$/.test(d||'') && !isNaN(new Date(d+'T00:00:00Z').getTime()); }
function mstFYLabel(from){ const y=fyStartYearOf(from); return 'FY '+y+'-'+String(y+1).slice(2); }
// Completed months (before the current month) that have transactions, plus the previous month itself.
function mstSelectableMonths(){
  const cur = monthKey(todayStr());
  const set = new Set(DB.transactions.map(t=>t.date&&t.date.slice(0,7)).filter(Boolean));
  set.add(mstPrevMonthKey(todayStr()));
  return Array.from(set).filter(ym=>ym<cur).sort().reverse();
}
function mstUI(){
  if(!window.__mstUI){ const ym = mstPrevMonthKey(todayStr()); const b = mstMonthBounds(ym); window.__mstUI = {ym, from:b.from, to:b.to, fy:String(fyStartYearOf(b.from))}; }
  return window.__mstUI;
}
function mstSetMonth(ym){ const u=mstUI(); const b=mstMonthBounds(ym); u.ym=ym; u.from=b.from; u.to=b.to; u.fy=String(fyStartYearOf(b.from)); render(); }
function mstSetFY(fy){ const u=mstUI(); u.fy=fy; const months=mstSelectableMonths().filter(ym=>String(fyStartYearOf(mstMonthBounds(ym).from))===fy); if(months.length) mstSetMonth(months[0]); else render(); }
function mstSetDate(field,val){ const u=mstUI(); u[field]=val; u.ym=''; render(); }
function mstOpenFor(ym){ mstSetMonthSilent(ym); go('monthlystatements'); }
function mstSetMonthSilent(ym){ const u=mstUI(); const b=mstMonthBounds(ym); u.ym=ym; u.from=b.from; u.to=b.to; u.fy=String(fyStartYearOf(b.from)); }

/* ---- classification helpers (read-only views of ledger lines) ---- */
function mstIsRev(t){ return t.type==='Reversal' || !!t.reversalOf; }
function mstSavingsKind(t){ if(mstIsRev(t) || t.type==='Opening Savings') return 'adj'; return t.credit==='MEMBER_SAVINGS' ? 'dep' : 'wd'; }
function mstSavingsMovement(txns){
  let dep=0, wd=0, adj=0;
  txns.forEach(t=>{
    if(t.credit!=='MEMBER_SAVINGS' && t.debit!=='MEMBER_SAVINGS') return;
    const k = mstSavingsKind(t);
    if(k==='dep') dep+=t.amount; else if(k==='wd') wd+=t.amount; else adj += (t.credit==='MEMBER_SAVINGS' ? t.amount : -t.amount);
  });
  return {dep:mstR2(dep), wd:mstR2(wd), adj:mstR2(adj)};
}

/* ---- per-member statement data ---- */
function mstMemberData(memberId, from, to){
  const m = DB.members.find(x=>x.id===memberId); if(!m) return null;
  const d0 = mstDayBefore(from);
  const pt = DB.transactions.filter(t=>t.date>=from && t.date<=to);
  const mine = pt.filter(t=>t.memberId===memberId);
  const sOpen = memberSavingsBalance(memberId, d0), sClose = memberSavingsBalance(memberId, to);
  const sm = mstSavingsMovement(mine);
  const savings = {open:sOpen, dep:sm.dep, wd:sm.wd, adj:sm.adj, close:sClose, diff:mstR2(sOpen+sm.dep-sm.wd+sm.adj-sClose)};
  const openInfos = memberDueInfos(memberId, d0), closeInfos = memberDueInfos(memberId, to);
  const myLoans = DB.loans.filter(l=>l.memberId===memberId);
  const myLoanIds = new Set(myLoans.map(l=>l.id));
  const loans = myLoans.map(loan=>{
    const disbDate = loan.disbursementDate || loan.sanctionDate || '';
    if(!disbDate || disbDate>to) return null;
    const oP = loanOutstandingAsOf(loan.id, d0), cP = loanOutstandingAsOf(loan.id, to);
    const lt = pt.filter(t=>t.loanId===loan.id);
    if(oP<=0.5 && cP<=0.5 && !lt.length) return null;
    let disb=0, rep=0, padj=0, intPaid=0, intRev=0;
    lt.forEach(t=>{
      const rev = mstIsRev(t);
      if(t.debit==='MEMBER_LOANS'){ if(rev) padj += t.amount; else disb += t.amount; }
      if(t.credit==='MEMBER_LOANS'){ if(rev) padj -= t.amount; else rep += t.amount; }
      if(t.credit==='INTEREST_INCOME' && !rev) intPaid += t.amount;
      if(t.debit==='INTEREST_INCOME') intRev += t.amount;
    });
    const oi = openInfos.find(i=>i.loan.id===loan.id), ci = closeInfos.find(i=>i.loan.id===loan.id);
    const sch = generateLoanSchedule(loan.id, to);
    const dueRows = sch.filter(s=>s.dueDate>=from && s.dueDate<=to);
    const instPrin = mstR2(dueRows.reduce((s,r)=>s+r.principalDue,0)), instInt = mstR2(dueRows.reduce((s,r)=>s+r.interestDue,0));
    const openIntDue = oi ? oi.totalInterestDue : 0, closeIntDue = ci ? ci.totalInterestDue : 0;
    const openPrinOver = oi ? oi.totalPrincipalDue : 0, closePrinOver = ci ? ci.totalPrincipalDue : 0;
    const intAdj = mstR2(closeIntDue - (openIntDue + instInt - (intPaid - intRev)));
    const next = sch.find(s=>s.status!=='Paid' && s.dueDate>to);
    return {
      loan, status: cP<=0.5 ? (oP>0.5 ? 'Closed during period' : 'Closed') : (loan.status||'Active'),
      prin:{open:oP, disb:mstR2(disb), rep:mstR2(rep), adj:mstR2(padj), close:cP, diff:mstR2(oP+disb-rep+padj-cP)},
      int:{open:openIntDue, accrued:instInt, paid:mstR2(intPaid), reversed:mstR2(intRev), adj:intAdj, close:closeIntDue},
      inst:{count:dueRows.length, prin:instPrin, int:instInt, total:mstR2(instPrin+instInt), paidPrin:mstR2(rep), paidInt:mstR2(intPaid),
            arrearsBF: oi ? oi.totalDue : 0, closeOverdue: ci ? ci.totalDue : 0, closeOverduePrin: closePrinOver, closeOverdueInt: closeIntDue, openOverduePrin: openPrinOver, next: next ? next.dueDate : ''}
    };
  }).filter(Boolean);
  // transaction details (everything the ledger holds for this member or her loans in the period)
  const det = pt.filter(t=>t.memberId===memberId || (t.loanId && myLoanIds.has(t.loanId)));
  let sb = sOpen, lb = mstR2(Array.from(myLoanIds).reduce((s,id)=>s+accountBalance('MEMBER_LOANS',{loanId:id, upToDate:d0}),0));
  const lOpenTotal = lb;
  const incomeAcc = ['FINE_INCOME','OTHER_INCOME','DONATION_INCOME'];
  const rows = det.map(t=>{
    const sav = (t.credit==='MEMBER_SAVINGS'?t.amount:0) - (t.debit==='MEMBER_SAVINGS'?t.amount:0);
    const prin = (t.debit==='MEMBER_LOANS'?t.amount:0) - (t.credit==='MEMBER_LOANS'?t.amount:0);
    const int = (t.credit==='INTEREST_INCOME'?t.amount:0) - (t.debit==='INTEREST_INCOME'?t.amount:0);
    let other = (incomeAcc.includes(t.credit)?t.amount:0) - (incomeAcc.includes(t.debit)?t.amount:0);
    if(!sav && !prin && !int && !other) other = t.amount;
    if(t.memberId===memberId) sb = mstR2(sb+sav);
    lb = mstR2(lb+prin);
    const tag = t.reversed ? ' [reversed]' : (t.reversalOf ? ' [reversal]' : '');
    return {date:t.date, voucher:t.voucherNo, particulars:(t.type||'')+(t.loanId?(' ('+t.loanId+')'):'')+(t.narration?(' — '+t.narration):'')+tag, sav:mstR2(sav), prin:mstR2(prin), int:mstR2(int), other:mstR2(other), savBal:sb, loanBal:lb};
  });
  const loansCloseTotal = mstR2(Array.from(myLoanIds).reduce((s,id)=>s+accountBalance('MEMBER_LOANS',{loanId:id, upToDate:to}),0));
  const intDueTotal = mstR2(closeInfos.reduce((s,i)=>s+i.totalInterestDue,0));
  const position = {savings:sClose, loanPrincipal:loansCloseTotal, interestDue:intDueTotal, payableToShg:mstR2(loansCloseTotal+intDueTotal)};
  position.derivedNet = mstR2(position.savings - position.payableToShg);
  const checks = {savingsDiff:savings.diff, loanDiffs:loans.map(l=>l.prin.diff),
    runningSavingsDiff:mstR2(sb - sClose), runningLoanDiff:mstR2(lb - loansCloseTotal),
    loanSectionVsLedger: mstR2(loans.reduce((s,l)=>s+l.prin.close,0) - loansCloseTotal)};
  checks.ok = Math.abs(checks.savingsDiff)<0.5 && checks.loanDiffs.every(d=>Math.abs(d)<0.5) && Math.abs(checks.runningSavingsDiff)<0.5 && Math.abs(checks.runningLoanDiff)<0.5 && Math.abs(checks.loanSectionVsLedger)<0.5;
  return {member:m, from, to, d0, savings, loans, rows, loanOpenTotal:lOpenTotal, position, checks, hadActivity: det.length>0};
}

/* ---- consolidated SHG data ---- */
function mstTrialBalanceAsOf(date){
  let dr=0, cr=0;
  allLedgerCodes().forEach(c=>{
    const bal = accountBalance(c,{upToDate:date}); const type = accountType(c);
    const normalDebit = (type==='asset'||type==='expense');
    const d = normalDebit ? Math.max(bal,0) : Math.max(-bal,0), k = normalDebit ? Math.max(-bal,0) : Math.max(bal,0);
    dr+=d; cr+=k;
  });
  return {dr:mstR2(dr), cr:mstR2(cr), diff:mstR2(dr-cr)};
}
function mstReceiptsPayments(from, to){
  const d0 = mstDayBefore(from);
  const cols = ['CASH','BANK'].concat(hasLegacyUPIData() ? ['UPI'] : []);
  const FUND = ['CASH','BANK','UPI'];
  const RK = ['sav','loanPrin','interest','cifrf','bankDraw','capital','otherRec'];
  const PK = ['disb','wd','bankRepay','bankInt','cifrfRepay','expenses','bankCharges','capitalPay','otherPay'];
  const mk = ()=>{ const o={}; cols.forEach(c=>o[c]=0); return o; };
  const rec = {}, pay = {}; RK.forEach(k=>rec[k]=mk()); PK.forEach(k=>pay[k]=mk());
  const contraIn = mk(), contraOut = mk();
  DB.transactions.filter(t=>t.date>=from && t.date<=to).forEach(t=>{
    const dIsF = FUND.includes(t.debit), cIsF = FUND.includes(t.credit);
    if(dIsF && cIsF){ if(cols.includes(t.debit)) contraIn[t.debit]+=t.amount; if(cols.includes(t.credit)) contraOut[t.credit]+=t.amount; return; }
    if(dIsF && cols.includes(t.debit)){
      const o = t.credit; let k='otherRec';
      if(o==='MEMBER_SAVINGS') k='sav'; else if(o==='MEMBER_LOANS') k='loanPrin'; else if(o==='INTEREST_INCOME') k='interest';
      else if(o==='CIF'||o==='REVOLVING_FUND') k='cifrf'; else if(o==='BANK_TL'||o==='BANK_CC') k='bankDraw'; else if(o==='SHG_FUND') k='capital';
      rec[k][t.debit]+=t.amount;
    } else if(cIsF && cols.includes(t.credit)){
      const o = t.debit; let k='otherPay';
      if(o==='MEMBER_LOANS') k='disb'; else if(o==='MEMBER_SAVINGS') k='wd'; else if(o==='BANK_TL'||o==='BANK_CC') k='bankRepay';
      else if(o==='INTEREST_EXPENSE') k='bankInt'; else if(o==='CIF'||o==='REVOLVING_FUND') k='cifrfRepay';
      else if(o==='EXP_Bank Charges') k='bankCharges'; else if(o.startsWith('EXP_')) k='expenses'; else if(o==='SHG_FUND') k='capitalPay';
      pay[k][t.credit]+=t.amount;
    }
  });
  const open = {}, close = {}, bookClose = {}, totRec = mk(), totPay = mk();
  cols.forEach(c=>{
    open[c] = accountBalance(c,{upToDate:d0}); bookClose[c] = accountBalance(c,{upToDate:to});
    RK.forEach(k=>{ rec[k][c]=mstR2(rec[k][c]); totRec[c]+=rec[k][c]; });
    PK.forEach(k=>{ pay[k][c]=mstR2(pay[k][c]); totPay[c]+=pay[k][c]; });
    contraIn[c]=mstR2(contraIn[c]); contraOut[c]=mstR2(contraOut[c]);
    close[c] = mstR2(open[c] + totRec[c] - totPay[c] + contraIn[c] - contraOut[c]);
    totRec[c]=mstR2(totRec[c]); totPay[c]=mstR2(totPay[c]);
  });
  const diff = {}; cols.forEach(c=>diff[c]=mstR2(close[c]-bookClose[c]));
  return {cols, rec, pay, contraIn, contraOut, open, close, bookClose, totRec, totPay, diff, ok: cols.every(c=>Math.abs(diff[c])<0.5)};
}
function mstConsolidatedData(from, to){
  const d0 = mstDayBefore(from);
  const pt = DB.transactions.filter(t=>t.date>=from && t.date<=to);
  const sm = mstSavingsMovement(pt);
  const savings = {open:accountBalance('MEMBER_SAVINGS',{upToDate:d0}), dep:sm.dep, wd:sm.wd, adj:sm.adj, close:accountBalance('MEMBER_SAVINGS',{upToDate:to})};
  savings.diff = mstR2(savings.open+savings.dep-savings.wd+savings.adj-savings.close);
  let disb=0, rep=0, padj=0, intRecd=0, intRev=0;
  pt.forEach(t=>{
    const rev = mstIsRev(t);
    if(t.debit==='MEMBER_LOANS'){ if(rev) padj+=t.amount; else disb+=t.amount; }
    if(t.credit==='MEMBER_LOANS'){ if(rev) padj-=t.amount; else rep+=t.amount; }
    if(t.credit==='INTEREST_INCOME' && !rev) intRecd+=t.amount;
    if(t.debit==='INTEREST_INCOME') intRev+=t.amount;
  });
  let overduePrin=0, overdueInt=0;
  DB.members.forEach(m=>{ memberDueInfos(m.id, to).forEach(i=>{ overduePrin+=i.totalPrincipalDue; overdueInt+=i.totalInterestDue; }); });
  const loans = {open:accountBalance('MEMBER_LOANS',{upToDate:d0}), disb:mstR2(disb), rep:mstR2(rep), adj:mstR2(padj), close:accountBalance('MEMBER_LOANS',{upToDate:to}),
    interestReceived:mstR2(intRecd-intRev), interestOutstanding:mstR2(overdueInt), overduePrincipal:mstR2(overduePrin), overdueInterest:mstR2(overdueInt)};
  loans.diff = mstR2(loans.open+loans.disb-loans.rep+loans.adj-loans.close);
  const corpusObj = calculateCorpus(to);
  const funds = {cif:accountBalance('CIF',{upToDate:to}), rf:accountBalance('REVOLVING_FUND',{upToDate:to}),
    corpus: (corpusObj && typeof corpusObj==='object') ? corpusObj.total : corpusObj,
    capitalFund: (corpusObj && typeof corpusObj==='object') ? corpusObj.capitalFund : 0,
    tl:accountBalance('BANK_TL',{upToDate:to}), cc:accountBalance('BANK_CC',{upToDate:to}), otherLiab:accountBalance('OTHER_LIABILITIES',{upToDate:to})};
  const rp = mstReceiptsPayments(from, to);
  // members covered by the statements vs the ledger control totals
  const members = activeMembers();
  const sumSav = mstR2(members.reduce((s,m)=>s+memberSavingsBalance(m.id,to),0));
  const sumLoan = mstR2(members.reduce((s,m)=>s+DB.loans.filter(l=>l.memberId===m.id).reduce((a,l)=>a+accountBalance('MEMBER_LOANS',{loanId:l.id,upToDate:to}),0),0));
  return {from, to, d0, savings, loans, funds, rp, memberCount:members.length, sumSav, sumLoan,
    savingsOutside: mstR2(savings.close - sumSav), loansOutside: mstR2(loans.close - sumLoan)};
}
function mstFingerprint(from, to){
  const pt = DB.transactions.filter(t=>t.date>=from && t.date<=to);
  const s = [pt.length, mstR2(pt.reduce((a,t)=>a+t.amount,0)), accountBalance('MEMBER_SAVINGS',{upToDate:to}), accountBalance('MEMBER_LOANS',{upToDate:to}),
    accountBalance('CASH',{upToDate:to}), accountBalance('BANK',{upToDate:to}), accountBalance('MEMBER_SAVINGS',{upToDate:mstDayBefore(from)})].join('|');
  let h = 5381; for(let i=0;i<s.length;i++) h = ((h<<5)+h + s.charCodeAt(i)) | 0;
  return (h>>>0).toString(16)+':'+pt.length;
}

/* ---- control checks & pre-print validation ---- */
function mstControlChecks(from, to, cons){
  cons = cons || mstConsolidatedData(from,to);
  const out = [];
  const add = (label, status, detail)=>out.push({label, status, detail});
  const rp = cons.rp;
  add('Cash Book Closing Balance', Math.abs(rp.diff.CASH)<0.5?'ok':'bad', Math.abs(rp.diff.CASH)<0.5 ? rupee(rp.bookClose.CASH)+' — agrees with Receipts & Payments' : 'Difference '+rupee(rp.diff.CASH)+' between Cash Book ('+rupee(rp.bookClose.CASH)+') and Receipts & Payments ('+rupee(rp.close.CASH)+')');
  add('Bank Book Closing Balance', Math.abs(rp.diff.BANK)<0.5?'ok':'bad', Math.abs(rp.diff.BANK)<0.5 ? rupee(rp.bookClose.BANK)+' — agrees with Receipts & Payments' : 'Difference '+rupee(rp.diff.BANK)+' between Bank Book ('+rupee(rp.bookClose.BANK)+') and Receipts & Payments ('+rupee(rp.close.BANK)+')');
  const sd = Math.abs(cons.savingsOutside)<0.5, ld = Math.abs(cons.loansOutside)<0.5;
  add('Ledger Closing Balance — Member Savings', Math.abs(cons.savings.diff)>=0.5?'bad':(sd?'ok':'warn'),
    Math.abs(cons.savings.diff)>=0.5 ? 'Opening + movement does not equal closing; difference '+rupee(cons.savings.diff) :
    (sd ? 'Sum of member statements = ledger '+rupee(cons.savings.close) : 'Ledger '+rupee(cons.savings.close)+' vs active members '+rupee(cons.sumSav)+' — '+rupee(cons.savingsOutside)+' is held for members who are not Active (not in these statements)'));
  add('Ledger Closing Balance — Member Loans', Math.abs(cons.loans.diff)>=0.5?'bad':(ld?'ok':'warn'),
    Math.abs(cons.loans.diff)>=0.5 ? 'Opening + movement does not equal closing; difference '+rupee(cons.loans.diff) :
    (ld ? 'Sum of member statements = ledger '+rupee(cons.loans.close) : 'Ledger '+rupee(cons.loans.close)+' vs active members '+rupee(cons.sumLoan)+' — '+rupee(cons.loansOutside)+' belongs to members who are not Active'));
  const tbA = mstTrialBalanceAsOf(to), tbN = generateTrialBalance();
  add('Trial Balance Status', (tbA.diff===0 && tbN.diff===0)?'ok':'bad', (tbA.diff===0 && tbN.diff===0) ? 'Debit = Credit as at '+fmtDate(to)+' and today' : 'Difference '+rupee(Math.abs(tbA.diff||tbN.diff))+' (as at period end '+rupee(Math.abs(tbA.diff))+', today '+rupee(Math.abs(tbN.diff))+')');
  let reconStatus='warn', reconDetail='No bank reconciliation has been recorded';
  try{
    const rc = computeBankRecon();
    if(DB.bankRecon && DB.bankRecon.statementDate){
      if(!rc.tallies){ reconStatus='bad'; reconDetail='Last recorded reconciliation (statement date '+fmtDate(DB.bankRecon.statementDate)+') shows a difference of '+rupee(rc.diff); }
      else if(DB.bankRecon.statementDate < to){ reconStatus='warn'; reconDetail='Reconciled up to '+fmtDate(DB.bankRecon.statementDate)+' — before the end of this period'; }
      else { reconStatus='ok'; reconDetail='Reconciled (statement date '+fmtDate(DB.bankRecon.statementDate)+')'; }
    }
  }catch(e){}
  add('Bank Reconciliation Status', reconStatus, reconDetail);
  const dq = runDataQuality(); const red = dq.filter(i=>i.sev==='red').length, amber = dq.filter(i=>i.sev==='amber').length;
  add('Data Quality Status', red?'bad':(amber?'warn':'ok'), red+' critical, '+amber+' warning(s)');
  const b = mstMonthBounds(from.slice(0,7)); const isMonth = (from===b.from && to===b.to);
  const closed = isMonth ? isPeriodClosed(from) : (DB.closedPeriods.length>0 && mstMonthsInRange(from,to).every(ym=>isPeriodClosed(ym+'-01')));
  add('Month-End Closing Status', closed?'ok':'warn', closed ? 'Period is closed' : 'Period is not closed yet — figures can still change');
  return out;
}
function mstMonthsInRange(from,to){ const out=[]; let ym=from.slice(0,7); const end=to.slice(0,7); let guard=0; while(ym<=end && guard++<600){ out.push(ym); const [y,m]=ym.split('-').map(Number); ym = new Date(Date.UTC(y,m,1)).toISOString().slice(0,7); } return out; }
function mstClosedMonthIntegrity(to){
  const issues = [], notes = [];
  (DB.closedPeriods||[]).filter(ym=>ym<=to.slice(0,7)).forEach(ym=>{
    const closeEntry = (DB.auditLog||[]).find(a=>a.action==='MONTH_CLOSE' && (a.details||'').startsWith(ym+' '));
    const reopenEntry = (DB.auditLog||[]).find(a=>a.action==='REOPEN_PERIOD' && (a.details||'').startsWith(ym+' '));
    if(!closeEntry || (reopenEntry && reopenEntry.ts>closeEntry.ts)) return;
    const late = DB.transactions.filter(t=>t.date.slice(0,7)===ym && t.createdAt && t.createdAt>closeEntry.ts);
    if(late.length) issues.push(ym+': '+late.length+' transaction(s) dated in this closed month were created after it was closed');
    const rev = DB.transactions.filter(t=>t.date.slice(0,7)===ym && t.reversed && t.modifiedAt && t.modifiedAt>closeEntry.ts);
    if(rev.length) notes.push(ym+': '+rev.length+' entr'+(rev.length>1?'ies':'y')+' reversed after closing (correction by reversal is the permitted method)');
  });
  return {issues, notes};
}
function mstValidate(from, to){
  const items = [];
  const add = (label, sev, ok, detail)=>items.push({label, sev, ok, detail});
  const cons = mstConsolidatedData(from,to);
  const controls = mstControlChecks(from,to,cons);
  const tb = controls.find(c=>c.label==='Trial Balance Status');
  add('Trial Balance tallies', 'red', tb.status==='ok', tb.detail);
  // cash never negative on any date in the period (and at period end)
  let minCash = accountBalance('CASH',{upToDate:mstDayBefore(from)}), minDate = mstDayBefore(from);
  Array.from(new Set(DB.transactions.filter(t=>t.date>=from&&t.date<=to).map(t=>t.date))).sort().slice(0,500).forEach(d=>{ const b=accountBalance('CASH',{upToDate:d}); if(b<minCash){ minCash=b; minDate=d; } });
  add('Cash is not negative', 'red', minCash>=-0.005, minCash>=-0.005 ? 'Lowest cash in the period '+rupee(minCash) : 'Cash was '+rupee(minCash)+' on '+fmtDate(minDate));
  const bankClose = accountBalance('BANK',{upToDate:to});
  add('Bank balance is valid', 'red', bankClose>=-0.005, 'Bank balance at period end '+rupee(bankClose));
  const members = activeMembers();
  const mdata = members.map(m=>mstMemberData(m.id,from,to));
  const sBad = mdata.filter(d=>d && (Math.abs(d.savings.diff)>=0.5 || Math.abs(d.checks.runningSavingsDiff)>=0.5));
  add('Savings balances reconcile', 'red', sBad.length===0 && Math.abs(cons.savings.diff)<0.5, sBad.length ? sBad.length+' member statement(s) do not reconcile with the savings ledger' : 'Every member\'s opening + movement = closing');
  const lBad = mdata.filter(d=>d && (d.checks.loanDiffs.some(x=>Math.abs(x)>=0.5) || Math.abs(d.checks.runningLoanDiff)>=0.5 || Math.abs(d.checks.loanSectionVsLedger)>=0.5));
  add('Loan outstanding reconciles', 'red', lBad.length===0 && Math.abs(cons.loans.diff)<0.5, lBad.length ? lBad.length+' member statement(s) do not reconcile with the loan ledger' : 'Every loan\'s opening + movement = closing');
  const orphan = DB.loans.filter(l=>!DB.members.some(m=>m.id===l.memberId));
  add('No orphan member loans', 'red', orphan.length===0, orphan.length ? orphan.length+' loan(s) belong to a member who does not exist ('+orphan.slice(0,3).map(l=>l.id).join(', ')+')' : 'All loans belong to a member');
  const seen = new Set(), dup = [];
  DB.loans.forEach(l=>{ if(seen.has(l.id)) dup.push(l.id); seen.add(l.id); });
  add('No duplicate loan IDs', 'red', dup.length===0, dup.length ? 'Duplicate: '+dup.join(', ') : 'All loan IDs are unique');
  const bad = DB.transactions.filter(t=>t.date<=to && (!mstValidDate(t.date) || !(t.amount>0) || !isFinite(t.amount) || !t.debit || !t.credit || t.debit===t.credit));
  add('No invalid transactions', 'red', bad.length===0, bad.length ? bad.length+' transaction(s) have a missing/invalid date, amount or account' : 'All transactions are well-formed');
  const dateOk = mstValidDate(from) && mstValidDate(to) && from<=to;
  add('Month-end date is valid', 'red', dateOk, dateOk ? 'Period '+fmtDate(from)+' to '+fmtDate(to) : 'Invalid From/To date');
  const future = dateOk && to>=todayStr();
  add('Period is complete', 'amber', !future, future ? 'The period has not ended yet — figures are not final' : 'Period has ended');
  const integ = mstClosedMonthIntegrity(to);
  add('Closed-month transactions not improperly altered', 'red', integ.issues.length===0, integ.issues.length ? integ.issues.join('; ') : ('No transaction was added to a closed month after closing'+(integ.notes.length?(' ('+integ.notes.join('; ')+')'):'')));
  const h = mstHistEntry(from,to);
  if(h && h.fingerprint){ const fp = mstFingerprint(from,to); add('Figures unchanged since first generated', 'amber', fp===h.fingerprint, fp===h.fingerprint ? 'Same figures as when first generated on '+fmtDate((h.firstGeneratedAt||'').slice(0,10)) : 'Figures differ from the first generation (a backdated entry or a reopened period may have changed this month)'); }
  const dqc = controls.find(c=>c.label==='Data Quality Status');
  add('Data Quality — no critical issues', 'red', dqc.status!=='bad', dqc.detail);
  const critical = items.filter(i=>!i.ok && i.sev==='red');
  return {items, critical, warnings: items.filter(i=>!i.ok && i.sev==='amber'), cons, controls, mdata};
}

/* ---- statement history (record of what was generated / printed / shared / sent) ----
   Only metadata is stored (counts, dates, check result, a fingerprint of the key figures). The
   statements themselves are NEVER stored: they are regenerated on demand from the ledger, so a
   closed month can be reproduced later without duplicating any transaction record. */
function mstHistKey(from,to){ return from+'_'+to; }
function mstHistEntry(from,to){ return (DB.statementHistory||[]).find(h=>h.key===mstHistKey(from,to)); }
function mstGenerate(from, to){
  if(!DB.statementHistory) DB.statementHistory = [];
  const v = mstValidate(from,to);
  const fp = mstFingerprint(from,to);
  const now = nowStamp(); const b = mstMonthBounds(from.slice(0,7));
  const closed = v.controls.find(c=>c.label==='Month-End Closing Status').status==='ok';
  let h = mstHistEntry(from,to);
  if(!h){
    h = {key:mstHistKey(from,to), from, to, label:mstPeriodLabel(from,to), ym:(from===b.from&&to===b.to)?from.slice(0,7):'',
      firstGeneratedAt:now, generatedCount:0, printedCount:0, sharedCount:0, printedAt:'', sharedAt:'', sentAt:'', sentBy:'', fingerprint:fp, fingerprintChanged:false};
    DB.statementHistory.push(h);
  } else if(h.fingerprint!==fp){ h.fingerprintChanged = true; }
  h.lastGeneratedAt = now; h.generatedCount++; h.members = v.mdata.length; h.statements = v.mdata.length + 1;
  h.checksPassed = v.critical.length===0; h.criticalCount = v.critical.length; h.closed = closed; h.generatedBy = DB.settings.currentUserName;
  logAudit('MONTHLY_STATEMENTS_GENERATED', h.label+': '+h.members+' member statement(s) + consolidated; accounting checks '+(h.checksPassed?'passed':'FAILED ('+h.criticalCount+' critical)')+'; month '+(closed?'closed':'not closed')+(h.fingerprintChanged?'; figures differ from first generation':''));
  saveDB();
  return h;
}
function mstEnsureGenerated(from,to){ return mstHistEntry(from,to) || mstGenerate(from,to); }
function mstMark(kind, n){
  const u = mstUI(); const h = mstEnsureGenerated(u.from,u.to); const now = nowStamp();
  if(kind==='printed'){ h.printedAt = now; h.printedCount += (n||1); logAudit('MONTHLY_STATEMENTS_PRINTED', h.label+': print dialog opened for '+(n||1)+' statement(s)'); }
  if(kind==='shared'){ h.sharedAt = now; h.sharedCount += (n||1); logAudit('MONTHLY_STATEMENTS_SHARED', h.label+': WhatsApp/Email link opened ('+(n||1)+')'); }
  saveDB();
}
function mstNoteShared(){ try{ mstMark('shared',1); }catch(e){} }
function mstStatusBadges(h){
  if(!h) return badge('Not generated','amber');
  return [badge('Generated','green'), h.printedAt?badge('Printed','green'):badge('Not printed','grey'), h.sharedAt?badge('Shared','green'):badge('Not shared','grey'), h.sentAt?badge('Sent','green'):badge('Not sent','grey')].join(' ');
}
function markMonthlyStatementsSent(){
  const u = mstUI(); const ym = monthKey(todayStr());
  const validPeriod = mstValidDate(u.from) && mstValidDate(u.to) && u.from<=u.to;
  if(validPeriod){
    const h = mstEnsureGenerated(u.from,u.to); h.sentAt = nowStamp(); h.sentBy = DB.settings.currentUserName;
  }
  // The current month's reminder is cleared ONLY when the period marked as sent is the one
  // currently required (the previous completed month). Marking any other (historical) period
  // updates just that period's history record.
  const reqB = mstMonthBounds(mstPrevMonthKey(todayStr()));
  const isRequiredPeriod = validPeriod && u.from===reqB.from && u.to===reqB.to;
  if(isRequiredPeriod) DB.settings.lastMonthlyStatementsYM = ym;
  logAudit('MONTHLY_STATEMENTS_SENT', 'Monthly Savings & Loan statements marked as sent'+(validPeriod?(' for '+mstPeriodLabel(u.from,u.to)):'')+' ('+activeMembers().length+' member(s))'+(isRequiredPeriod?'; reminder cleared for '+ym+'.':'; current-month reminder unchanged.'));
  flash('ok','Marked as sent — recorded in the statement history and audit trail.'); render();
}
// concise WhatsApp/Email text — presentation only; the printed statement never uses this text.
function mstMemberText(d){
  const p = d.position, lines = [(DB.profile.name||'SHG')+' — '+aiT('Monthly Statement','मासिक विवरण')+' '+mstPeriodLabel(d.from,d.to), d.member.name+' ('+d.member.id+'), '+aiT('as on','दिनांक')+' '+fmtDate(d.to), '',
    aiT('Savings','बचत')+': '+aiT('Opening','प्रारंभिक')+' '+rupee(d.savings.open)+', '+aiT('Deposited','जमा')+' '+rupee(d.savings.dep)+', '+aiT('Withdrawn','निकासी')+' '+rupee(d.savings.wd)+', '+aiT('Closing','अंतिम')+' '+rupee(d.savings.close)];
  d.loans.forEach(l=>lines.push(aiT('Loan','ऋण')+' '+l.loan.id+': '+aiT('Principal outstanding','मूलधन शेष')+' '+rupee(l.prin.close)+', '+aiT('Repaid this period','इस अवधि में चुकाया')+' '+rupee(l.prin.rep)+' + '+aiT('Interest','ब्याज')+' '+rupee(l.int.paid)+(l.inst.closeOverdue>0.5?(', '+aiT('Overdue','अतिदेय')+' '+rupee(l.inst.closeOverdue)):'')+(l.inst.next?(', '+aiT('Next due','अगली देय तिथि')+' '+fmtDate(l.inst.next)):'')));
  lines.push('', aiT('Loan principal payable to SHG','एसएचजी को देय ऋण मूलधन')+': '+rupee(p.loanPrincipal)+'  |  '+aiT('Interest due','देय ब्याज')+': '+rupee(p.interestDue));
  return lines.join('\n');
}

/* ---- document rendering (print-ready) ---- */
function mstA(n){ return rightCell(rupee(n||0)); }
function mstT(headers, rows, opts){
  opts = opts||{};
  let h = `<table class="stmt-table${opts.cls?(' '+opts.cls):''}"><thead><tr>${headers.map((x,i)=>`<th${(opts.num&&opts.num.includes(i))?' class="num"':''}>${esc(x)}</th>`).join('')}</tr></thead><tbody>`;
  rows.forEach(r=>{
    const bold = r.bold; const cells = r.cells || r;
    h += '<tr'+(bold?' class="stmt-total"':'')+'>' + cells.map(c=>{
      if(typeof c==='string' && c.startsWith('§R§')) return `<td class="num">${c.slice(3)}</td>`;
      return `<td>${c}</td>`;
    }).join('') + '</tr>';
  });
  return h+'</tbody></table>';
}
function mstShgHeaderHTML(){
  const p = DB.profile, b = (p.banks||[])[0];
  const loc = [p.village,p.gp,p.block,p.district,p.state].filter(Boolean).map(esc).join(' / ');
  return `<div class="stmt-shg"><div class="stmt-shgname">${esc(p.name||aiT('Self Help Group','स्वयं सहायता समूह'))}</div>
    <div>${loc || '&nbsp;'}</div>
    <div class="stmt-small">${aiT('Village / GP / Block / District / State','गाँव / ग्राम पंचायत / ब्लॉक / जिला / राज्य')}${p.shgId?(' &nbsp;|&nbsp; '+aiT('SHG ID','एसएचजी आईडी')+': '+esc(p.shgId)):''}${b?(' &nbsp;|&nbsp; '+aiT('Bank','बैंक')+': '+esc(b.bank||'')+(b.accno?(' A/c '+esc(b.accno)):'')):''}</div></div>`;
}
function mstKV(rows){ return mstT([aiT('Particular','विवरण'),aiT('Details','ब्यौरा')], rows.map(r=>[esc(r[0]), r[2]?r[1]:esc(r[1]||'—')]), {cls:'stmt-kv'}); }
function mstMemberDocHTML(d){
  const m = d.member, lbl = mstPeriodLabel(d.from,d.to);
  const P = aiT('Particular','विवरण'), AMT = aiT('Amount (₹)','राशि (₹)');
  let h = `<section class="stmt-page stmt-portrait">${mstShgHeaderHTML()}
    <h3 class="stmt-title">${aiT('MEMBER MONTHLY STATEMENT','सदस्य मासिक विवरण')}</h3>
    <div class="stmt-meta"><span>${aiT('Month','माह')}: <b>${esc(lbl)}</b></span><span>${aiT('Financial Year','वित्तीय वर्ष')}: <b>${esc(mstFYLabel(d.from))}</b></span><span>${aiT('Period','अवधि')}: ${esc(fmtDate(d.from))} – ${esc(fmtDate(d.to))}</span></div>`;
  h += `<h4>${aiT('Member Details','सदस्य विवरण')}</h4>` + mstKV([
    [aiT('Member ID','सदस्य आईडी'), m.id], [aiT('Member Name','सदस्य का नाम'), m.name], [aiT('Father\'s/Husband\'s Name','पिता/पति का नाम'), m.fatherHusband],
    [aiT('Date of Joining','जुड़ने की तिथि'), m.doj?fmtDate(m.doj):(m.joinDate?fmtDate(m.joinDate):'')], [aiT('Mobile','मोबाइल'), m.mobile]]);
  const s = d.savings;
  h += `<h4>${aiT('Savings Statement','बचत विवरण')}</h4>` + mstT([P,AMT],[
    [aiT('Opening Savings Balance','प्रारंभिक बचत शेष'), mstA(s.open)], [aiT('Savings Deposited During Month','माह में जमा बचत'), mstA(s.dep)],
    [aiT('Savings Withdrawn During Month','माह में निकाली गई बचत'), mstA(s.wd)], [aiT('Other Savings Adjustments (reversals / brought-forward)','अन्य बचत समायोजन (उलटाव / आगे लाया गया)'), mstA(s.adj)],
    {cells:[aiT('Closing Savings Balance','अंतिम बचत शेष'), mstA(s.close)], bold:true}], {num:[1]});
  if(!d.loans.length) h += `<h4>${aiT('Loan Statement','ऋण विवरण')}</h4><p class="stmt-small">${aiT('No loan outstanding or transacted in this period.','इस अवधि में कोई ऋण बकाया या लेन-देन नहीं।')}</p>`;
  d.loans.forEach(L=>{
    const ln = L.loan;
    h += `<div class="stmt-loan"><h4>${aiT('Loan','ऋण')} ${esc(ln.id)}</h4>` + mstKV([
      [aiT('Loan ID','ऋण आईडी'), ln.id], [aiT('Loan Date','ऋण तिथि'), fmtDate(ln.disbursementDate||ln.sanctionDate)], [aiT('Purpose','उद्देश्य'), ln.purpose],
      [aiT('Principal Amount','मूलधन राशि'), rupee(ln.principal)], [aiT('Interest Rate','ब्याज दर'), (ln.interestRate||0)+'% '+aiT('p.a.','वार्षिक')],
      [aiT('Interest Method','ब्याज पद्धति'), (ln.interestMethod==='reducing')?aiT('Reducing balance','घटते शेष पर'):aiT('Flat','फ्लैट')],
      [aiT('Instalments','किस्तें'), String(ln.instalments||'')], [aiT('Frequency','आवृत्ति'), ln.frequency||'Monthly'], [aiT('Loan Status','ऋण स्थिति'), L.status]]);
    h += `<h5>${aiT('Monthly Loan Movement (Principal)','मासिक ऋण गतिविधि (मूलधन)')}</h5>` + mstT([P,AMT],[
      [aiT('Opening Principal Outstanding','प्रारंभिक मूलधन शेष'), mstA(L.prin.open)], [aiT('Principal Disbursed During Month','माह में वितरित मूलधन'), mstA(L.prin.disb)],
      [aiT('Principal Repaid During Month','माह में चुकाया मूलधन'), mstA(L.prin.rep)], [aiT('Reversal Adjustments, if any','उलटाव समायोजन, यदि कोई'), mstA(L.prin.adj)],
      {cells:[aiT('Closing Principal Outstanding','अंतिम मूलधन शेष'), mstA(L.prin.close)], bold:true}], {num:[1]});
    h += `<h5>${aiT('Interest','ब्याज')}</h5>` + mstT([P,AMT],[
      [aiT('Opening Interest Due','प्रारंभिक देय ब्याज'), mstA(L.int.open)], [aiT('Interest Accrued/Due During Month','माह में देय ब्याज'), mstA(L.int.accrued)],
      [aiT('Interest Paid During Month','माह में चुकाया ब्याज'), mstA(L.int.paid)],
      [aiT('Interest payments reversed during month','माह में उलटे गए ब्याज भुगतान'), mstA(L.int.reversed)],
      [aiT('Interest Adjustment, if any (reversal / advance — derived)','ब्याज समायोजन, यदि कोई (उलटाव / अग्रिम — व्युत्पन्न)'), mstA(L.int.adj)],
      {cells:[aiT('Closing Interest Due','अंतिम देय ब्याज'), mstA(L.int.close)], bold:true}], {num:[1]});
    h += `<h5>${aiT('Instalment / Due Information','किस्त / देय जानकारी')}</h5>` + mstT([P,AMT],[
      [aiT('Instalment(s) falling due during month','माह में देय किस्तें'), esc(String(L.inst.count))], [aiT('Principal due','देय मूलधन'), mstA(L.inst.prin)], [aiT('Interest due','देय ब्याज'), mstA(L.inst.int)],
      [aiT('Total due','कुल देय'), mstA(L.inst.total)], [aiT('Principal paid','चुकाया मूलधन'), mstA(L.inst.paidPrin)], [aiT('Interest paid','चुकाया ब्याज'), mstA(L.inst.paidInt)],
      [aiT('Arrears carried forward (opening overdue)','आगे लाया गया बकाया (प्रारंभिक अतिदेय)'), mstA(L.inst.arrearsBF)],
      {cells:[aiT('Closing overdue amount (Principal + Interest)','अंतिम अतिदेय राशि (मूलधन + ब्याज)'), mstA(L.inst.closeOverdue)], bold:true},
      [aiT('— of which Principal','— जिसमें मूलधन'), mstA(L.inst.closeOverduePrin)], [aiT('— of which Interest','— जिसमें ब्याज'), mstA(L.inst.closeOverdueInt)],
      [aiT('Next due date','अगली देय तिथि'), L.inst.next?esc(fmtDate(L.inst.next)):'—']], {num:[1]});
    h += `</div>`;
  });
  h += `<h4>${aiT('Transaction Details','लेन-देन विवरण')}</h4>`;
  if(!d.rows.length) h += `<p class="stmt-small">${aiT('No transactions during this period.','इस अवधि में कोई लेन-देन नहीं।')}</p>`;
  else {
    const tot = d.rows.reduce((a,r)=>({sav:a.sav+r.sav,prin:a.prin+r.prin,int:a.int+r.int,other:a.other+r.other}),{sav:0,prin:0,int:0,other:0});
    h += mstT([aiT('Date','तिथि'),aiT('Particulars','विवरण'),aiT('Savings (+Dep / −Wd)','बचत (+जमा / −निकासी)'),aiT('Loan Principal (+Disb / −Repaid)','ऋण मूलधन (+वितरण / −चुकौती)'),aiT('Interest Paid','ब्याज भुगतान'),aiT('Other','अन्य'),aiT('Savings Balance','बचत शेष'),aiT('Loan Principal Balance','ऋण मूलधन शेष')],
      d.rows.map(r=>[esc(fmtDate(r.date)), esc(r.particulars), mstA(r.sav), mstA(r.prin), mstA(r.int), mstA(r.other), mstA(r.savBal), mstA(r.loanBal)])
      .concat([{cells:[ '', aiT('Total for the period','अवधि का कुल'), mstA(tot.sav), mstA(tot.prin), mstA(tot.int), mstA(tot.other), '', ''], bold:true}]), {num:[2,3,4,5,6,7], cls:'stmt-txn'});
  }
  const p = d.position;
  h += `<h4>${aiT('Member Financial Position as at Month-End','माह-अंत पर सदस्य की वित्तीय स्थिति')} (${esc(fmtDate(d.to))})</h4>` + mstT([P,AMT],[
    [aiT('Savings Balance (payable by SHG to member)','बचत शेष (एसएचजी द्वारा सदस्य को देय)'), mstA(p.savings)],
    [aiT('Total Loan Principal Outstanding','कुल ऋण मूलधन शेष'), mstA(p.loanPrincipal)], [aiT('Interest Due','देय ब्याज'), mstA(p.interestDue)],
    {cells:[aiT('Total Amount Payable to SHG (Principal + Interest)','एसएचजी को देय कुल राशि (मूलधन + ब्याज)'), mstA(p.payableToShg)], bold:true},
    [aiT('Net Member Position — derived figure for information only (Savings − Amount Payable to SHG)','सदस्य की शुद्ध स्थिति — केवल जानकारी हेतु व्युत्पन्न (बचत − एसएचजी को देय)'), mstA(p.derivedNet)]], {num:[1]});
  h += `<p class="stmt-note">${aiT('Loan outstanding is an amount payable by the member to the SHG. Savings balance is an amount payable by the SHG to the member, subject to the SHG\'s rules and records.','ऋण शेष सदस्य द्वारा एसएचजी को देय राशि है। बचत शेष एसएचजी द्वारा सदस्य को देय राशि है, जो एसएचजी के नियमों और अभिलेखों के अधीन है।')}</p>`;
  h += `<p class="stmt-small">${aiT('Prepared from the SHG\'s books of account. Generated on','एसएचजी की लेखा पुस्तकों से तैयार। तैयार किया गया')} ${esc(fmtDate(todayStr()))}.</p></section>`;
  return h;
}
function mstCertificationHTML(){
  const p = DB.profile;
  return `<h4>${aiT('Certification','प्रमाणन')}</h4><p>${aiT('We certify that the above statement has been prepared from the books and records of the Self Help Group for the month shown above and represents the transactions recorded in the SHG\'s accounting system.','हम प्रमाणित करते हैं कि उपरोक्त विवरण स्वयं सहायता समूह की लेखा पुस्तकों और अभिलेखों से ऊपर दर्शाए माह के लिए तैयार किया गया है और यह समूह की लेखा प्रणाली में दर्ज लेन-देन को दर्शाता है।')}</p>` +
    mstT([aiT('Designation','पदनाम'),aiT('Name','नाम'),aiT('Signature','हस्ताक्षर')],[
      [aiT('President','अध्यक्ष'), esc(p.president||''), '<div class="stmt-sign"></div>'], [aiT('Secretary','सचिव'), esc(p.secretary||''), '<div class="stmt-sign"></div>'],
      [aiT('Treasurer','कोषाध्यक्ष'), esc(p.treasurer||''), '<div class="stmt-sign"></div>'],
      [aiT('Date','तिथि'), '', '<div class="stmt-sign"></div>'], [aiT('Place','स्थान'), esc(p.village||''), '<div class="stmt-sign"></div>']], {cls:'stmt-sig'});
}
function mstControlTableHTML(controls){
  const sym = {ok:'✓ '+aiT('Reconciled','मिलान'), warn:'⚠ '+aiT('Attention Required','ध्यान आवश्यक'), bad:'✕ '+aiT('Difference Found','अंतर पाया गया')};
  return mstT([aiT('Control','नियंत्रण'),aiT('Status','स्थिति'),aiT('Detail','विवरण')], controls.map(c=>[esc(c.label), `<span class="stmt-st ${c.status}">${sym[c.status]}</span>`, esc(c.detail)]), {cls:'stmt-ctl'});
}
function mstConsolidatedDocHTML(c, controls){
  const lbl = mstPeriodLabel(c.from,c.to), P = aiT('Particular','विवरण'), AMT = aiT('Amount (₹)','राशि (₹)');
  const s = c.savings, l = c.loans, f = c.funds, rp = c.rp;
  let h = `<section class="stmt-page stmt-landscape">${mstShgHeaderHTML()}
    <h3 class="stmt-title">${aiT('SHG CONSOLIDATED MONTHLY STATEMENT','एसएचजी समेकित मासिक विवरण')}</h3>
    <div class="stmt-meta"><span>${aiT('Month','माह')}: <b>${esc(lbl)}</b></span><span>${aiT('Financial Year','वित्तीय वर्ष')}: <b>${esc(mstFYLabel(c.from))}</b></span><span>${aiT('Period','अवधि')}: ${esc(fmtDate(c.from))} – ${esc(fmtDate(c.to))}</span><span>${aiT('Active members','सक्रिय सदस्य')}: ${c.memberCount}</span></div>`;
  h += `<div class="stmt-cols"><div>
    <h4>A. ${aiT('Member Savings Summary','सदस्य बचत सारांश')}</h4>` + mstT([P,AMT],[
      [aiT('Opening Member Savings','प्रारंभिक सदस्य बचत'), mstA(s.open)], [aiT('Savings During Month','माह में बचत'), mstA(s.dep)], [aiT('Withdrawals During Month','माह में निकासी'), mstA(s.wd)],
      [aiT('Reversals / brought-forward adjustments','उलटाव / आगे लाए गए समायोजन'), mstA(s.adj)], {cells:[aiT('Closing Member Savings','अंतिम सदस्य बचत'), mstA(s.close)], bold:true}], {num:[1]}) +
    `<h4>B. ${aiT('Internal Loan Summary','आंतरिक ऋण सारांश')}</h4>` + mstT([P,AMT],[
      [aiT('Opening Loan Outstanding','प्रारंभिक ऋण शेष'), mstA(l.open)], [aiT('New Loans During Month','माह में नए ऋण'), mstA(l.disb)], [aiT('Principal Repaid','चुकाया मूलधन'), mstA(l.rep)],
      [aiT('Reversal adjustments','उलटाव समायोजन'), mstA(l.adj)], {cells:[aiT('Closing Loan Outstanding','अंतिम ऋण शेष'), mstA(l.close)], bold:true},
      [aiT('Interest Received','प्राप्त ब्याज'), mstA(l.interestReceived)], [aiT('Interest Outstanding (due & unpaid)','बकाया ब्याज (देय एवं अदत्त)'), mstA(l.interestOutstanding)],
      [aiT('Overdue Principal','अतिदेय मूलधन'), mstA(l.overduePrincipal)], [aiT('Overdue Interest','अतिदेय ब्याज'), mstA(l.overdueInterest)]], {num:[1]}) +
    `<h4>C. ${aiT('Other Funds (shown separately — borrowed funds are not added to member savings)','अन्य निधियाँ (अलग दर्शाई गई — उधार निधि को सदस्य बचत में नहीं जोड़ा गया)')}</h4>` + mstT([P,AMT],[
      [aiT('CIF Outstanding','सीआईएफ बकाया'), mstA(f.cif)], [aiT('Revolving Fund','रिवॉल्विंग फंड'), mstA(f.rf)],
      [aiT('Corpus / Own Funds (Savings + Capital Fund + Revolving Fund)','कोष / स्वयं की निधि (बचत + पूंजी निधि + रिवॉल्विंग फंड)'), mstA(f.corpus)],
      [aiT('Bank Term Loan','बैंक सावधि ऋण'), mstA(f.tl)], [aiT('Bank Cash Credit','बैंक कैश क्रेडिट'), mstA(f.cc)], [aiT('Other Liabilities','अन्य देनदारियाँ'), mstA(f.otherLiab)]], {num:[1]}) +
    `</div><div>`;
  const cols = rp.cols, CL = {CASH:aiT('Cash','नकद'),BANK:aiT('Bank','बैंक'),UPI:'UPI'};
  const rowOf = (label, o)=>[label].concat(cols.map(cn=>mstA(o[cn]))).concat([mstA(cols.reduce((a,cn)=>a+(o[cn]||0),0))]);
  const sumRow = (label, o)=>({cells:rowOf(label,o), bold:true});
  const hdr = [P].concat(cols.map(cn=>CL[cn])).concat([aiT('Total','कुल')]);
  const nums = cols.map((_,i)=>i+1).concat([cols.length+1]);
  const rLab = {sav:'Member Savings',loanPrin:'Loan Repayment – Principal',interest:'Interest Received',cifrf:'CIF / RF Receipts',bankDraw:'Bank Loan Drawal',capital:'Capital / Opening Balance Introduced',otherRec:'Other Receipts (fines, donations, bank interest, etc.)'};
  const rHi = {sav:'सदस्य बचत',loanPrin:'ऋण चुकौती – मूलधन',interest:'प्राप्त ब्याज',cifrf:'सीआईएफ / आरएफ प्राप्तियाँ',bankDraw:'बैंक ऋण आहरण',capital:'पूंजी / प्रारंभिक शेष',otherRec:'अन्य प्राप्तियाँ (जुर्माना, दान, बैंक ब्याज आदि)'};
  const pLab = {disb:'Member Loan Disbursement',wd:'Savings Withdrawal',bankRepay:'Bank Loan Repayment',bankInt:'Bank Loan Interest Paid',cifrfRepay:'CIF / RF Repayment',expenses:'Expenses',bankCharges:'Bank Charges',capitalPay:'Capital Returned',otherPay:'Other Payments'};
  const pHi = {disb:'सदस्य ऋण वितरण',wd:'बचत निकासी',bankRepay:'बैंक ऋण चुकौती',bankInt:'बैंक ऋण ब्याज भुगतान',cifrfRepay:'सीआईएफ / आरएफ चुकौती',expenses:'व्यय',bankCharges:'बैंक शुल्क',capitalPay:'पूंजी वापसी',otherPay:'अन्य भुगतान'};
  const rrows = [{cells:rowOf(aiT('Opening Balance','प्रारंभिक शेष'), rp.open), bold:true}];
  Object.keys(rLab).forEach(k=>rrows.push(rowOf(aiT(rLab[k],rHi[k]), rp.rec[k])));
  rrows.push(sumRow(aiT('Total Receipts','कुल प्राप्तियाँ'), rp.totRec));
  Object.keys(pLab).forEach(k=>rrows.push(rowOf(aiT(pLab[k],pHi[k]), rp.pay[k])));
  rrows.push(sumRow(aiT('Total Payments','कुल भुगतान'), rp.totPay));
  rrows.push(rowOf(aiT('Cash ↔ Bank transfers in (contra)','नकद ↔ बैंक अंतरण प्राप्त'), rp.contraIn));
  rrows.push(rowOf(aiT('Cash ↔ Bank transfers out (contra)','नकद ↔ बैंक अंतरण भेजा'), rp.contraOut));
  rrows.push(sumRow(aiT('Closing Balance','अंतिम शेष'), rp.close));
  const totalFunds = mstR2(cols.reduce((a,cn)=>a+rp.close[cn],0));
  h += `<h4>${aiT('Monthly Receipts &amp; Payments Summary','मासिक प्राप्ति एवं भुगतान सारांश')}</h4>` + mstT(hdr, rrows, {num:nums}) +
    `<p class="stmt-small">${aiT('Closing Cash','अंतिम नकद')}: <b>${rupee(rp.close.CASH)}</b> &nbsp; ${aiT('Closing Bank','अंतिम बैंक')}: <b>${rupee(rp.close.BANK)}</b> &nbsp; ${aiT('Total Closing Funds','कुल अंतिम निधि')}: <b>${rupee(totalFunds)}</b></p>` +
    `</div></div>`;
  h += `<h4>${aiT('Accounting Control Check','लेखा नियंत्रण जाँच')}</h4>` + mstControlTableHTML(controls);
  h += mstCertificationHTML() + `</section>`;
  return h;
}
function mstControlSummaryHTML(v, from, to){
  const c = v.cons, mem = v.mdata;
  const sumOpen = mstR2(mem.reduce((a,d)=>a+d.savings.open,0)), sumClose = mstR2(mem.reduce((a,d)=>a+d.savings.close,0));
  const sumLoanClose = mstR2(mem.reduce((a,d)=>a+d.position.loanPrincipal,0)), sumInt = mstR2(mem.reduce((a,d)=>a+d.position.interestDue,0));
  const okS = Math.abs(sumClose-c.savings.close)<0.5, okL = Math.abs(sumLoanClose-c.loans.close)<0.5;
  const st = (ok, warnTxt)=>`<span class="stmt-st ${ok?'ok':'warn'}">${ok?'✓ '+aiT('Agrees','मेल खाता है'):'⚠ '+warnTxt}</span>`;
  let h = `<section class="stmt-page stmt-portrait">${mstShgHeaderHTML()}<h3 class="stmt-title">${aiT('MONTHLY STATEMENT CONTROL SUMMARY','मासिक विवरण नियंत्रण सारांश')}</h3>
    <div class="stmt-meta"><span>${aiT('Month','माह')}: <b>${esc(mstPeriodLabel(from,to))}</b></span><span>${aiT('Member statements','सदस्य विवरण')}: ${mem.length}</span></div>`;
  h += mstT([aiT('Control','नियंत्रण'),aiT('Sum of all member statements','सभी सदस्य विवरणों का योग'),aiT('Accounting records (ledger)','लेखा अभिलेख (खाता-बही)'),aiT('Result','परिणाम')],[
    [aiT('Member savings — closing','सदस्य बचत — अंतिम'), mstA(sumClose), mstA(c.savings.close), st(okS, aiT('Difference','अंतर')+' '+rupee(c.savings.close-sumClose)+' — '+aiT('held for non-active members','गैर-सक्रिय सदस्यों के पास'))],
    [aiT('Member loan principal — closing','सदस्य ऋण मूलधन — अंतिम'), mstA(sumLoanClose), mstA(c.loans.close), st(okL, aiT('Difference','अंतर')+' '+rupee(c.loans.close-sumLoanClose)+' — '+aiT('non-active members','गैर-सक्रिय सदस्य'))],
    [aiT('Member savings — opening','सदस्य बचत — प्रारंभिक'), mstA(sumOpen), mstA(c.savings.open), st(Math.abs(sumOpen-c.savings.open)<0.5, aiT('Difference','अंतर')+' '+rupee(c.savings.open-sumOpen))],
    [aiT('Interest due & unpaid','देय एवं अदत्त ब्याज'), mstA(sumInt), mstA(c.loans.interestOutstanding), st(Math.abs(sumInt-c.loans.interestOutstanding)<0.5, aiT('Difference','अंतर')+' '+rupee(c.loans.interestOutstanding-sumInt))]],
    {num:[1,2]});
  h += `<h4>${aiT('Accounting Control Check','लेखा नियंत्रण जाँच')}</h4>` + mstControlTableHTML(v.controls);
  if(v.critical.length) h += `<div class="stmt-warnbox">${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))}<ul>${v.critical.map(i=>'<li>'+esc(i.label)+' — '+esc(i.detail)+'</li>').join('')}</ul></div>`;
  h += `</section>`;
  return h;
}
function mstCoverHTML(v, from, to){
  return `<section class="stmt-page stmt-portrait">${mstShgHeaderHTML()}<h2 class="stmt-cover">${aiT('Monthly Member Statements','मासिक सदस्य विवरण')}</h2>
    <p class="stmt-cover2">${esc(mstPeriodLabel(from,to))} &nbsp;|&nbsp; ${esc(mstFYLabel(from))}</p>
    ${mstKV([[aiT('Period','अवधि'), fmtDate(from)+' – '+fmtDate(to)],[aiT('Members covered','शामिल सदस्य'), String(v.mdata.length)],[aiT('Contents','विषय-सूची'), aiT('Consolidated Monthly Statement, one statement per member (each on a new page), Control Summary','समेकित मासिक विवरण, प्रत्येक सदस्य का एक विवरण (नए पृष्ठ पर), नियंत्रण सारांश')],
      [aiT('Accounting checks','लेखा जाँच'), v.critical.length ? aiT('Issues found — please review before filing','समस्याएँ मिलीं — रिकॉर्ड में रखने से पहले देखें') : aiT('All critical checks passed','सभी महत्वपूर्ण जाँच सफल')],[aiT('Generated on','तैयार किया गया'), fmtDate(todayStr())]])}
    <p class="stmt-small">${aiT('This is a presentation of the SHG\'s accounting records. It does not change any entry.','यह एसएचजी के लेखा अभिलेखों की प्रस्तुति है। यह किसी प्रविष्टि को नहीं बदलता।')}</p></section>`;
}
function mstPrintStyle(label){
  const s = String((DB.profile.name||'SHG')+' — '+aiT('Monthly Statement','मासिक विवरण')+' — '+label).replace(/[\\"\n\r]/g,' ');
  return `<style>@page stmtp{size:A4 portrait;margin:17mm 12mm 16mm 12mm;@top-left{content:"${s}";font-size:8pt;color:#444}@bottom-center{content:"${aiT('Page','पृष्ठ')} " counter(page) " ${aiT('of','/')} " counter(pages);font-size:8pt;color:#444}}
@page stmtl{size:A4 landscape;margin:15mm 12mm 14mm 12mm;@top-left{content:"${s}";font-size:8pt;color:#444}@bottom-center{content:"${aiT('Page','पृष्ठ')} " counter(page) " ${aiT('of','/')} " counter(pages);font-size:8pt;color:#444}}</style>`;
}

/* ---- screens & actions ---- */
function mstOpenDoc(kind, memberId, autoPrint, printAnyway){
  const u = mstUI(), from = u.from, to = u.to;
  if(!mstValidDate(from) || !mstValidDate(to) || from>to){ flash('error','Select a valid From and To date first.'); render(); return; }
  const v = mstValidate(from,to);
  let body = '', title = '';
  if(kind==='member'){
    const d = v.mdata.find(x=>x && x.member.id===memberId) || mstMemberData(memberId,from,to);
    if(!d){ flash('error','Member not found.'); render(); return; }
    body = mstMemberDocHTML(d); title = d.member.name;
  } else if(kind==='consolidated'){
    body = mstConsolidatedDocHTML(v.cons, v.controls); title = 'Consolidated Monthly Statement';
  } else {
    body = mstCoverHTML(v,from,to) + mstConsolidatedDocHTML(v.cons, v.controls) + v.mdata.filter(Boolean).map(mstMemberDocHTML).join('') + mstControlSummaryHTML(v,from,to);
    title = 'All members';
  }
  mstEnsureGenerated(from,to);
  window.__mstCurrent = {kind, memberId:memberId||'', from, to, count: kind==='all' ? v.mdata.length+3 : 1};
  const warn = (v.critical.length && kind!=='member') ? `<div class="msg err no-print">${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))} (${v.critical.length})</div>` : '';
  openModal(`<button class="close" onclick="closeModal()">×</button>
    <div class="row no-print" style="margin-bottom:8px"><button class="btn" onclick="mstDoPrint()">🖨 ${aiT('Print','प्रिंट')}</button><button class="btn secondary" onclick="closeModal()">${aiT('Close','बंद करें')}</button>
    <span class="hint" style="align-self:center">${esc(title)} — ${esc(mstPeriodLabel(from,to))}. ${aiT('A4 print: choose "Save as PDF" or your printer; keep margins on Default and Headers/footers off.','A4 प्रिंट: "Save as PDF" या प्रिंटर चुनें; मार्जिन Default रखें और Headers/footers बंद रखें।')}</span></div>
    ${warn}${mstPrintStyle(mstPeriodLabel(from,to))}<div class="stmt-doc">${body}</div>`, true);
  try{ const md = document.querySelector('#modalRoot .modal'); if(md) md.style.maxWidth = (kind==='member' ? '900px' : '1180px'); }catch(e){}
  if(printAnyway) logAudit('STATEMENT_PRINT_ANYWAY', mstPeriodLabel(from,to)+': Print All opened despite '+v.critical.length+' critical accounting/data-quality item(s).');
  if(autoPrint) setTimeout(mstDoPrint, 350);
}
function mstDoPrint(){
  const c = window.__mstCurrent; if(!c) return;
  if(typeof document!=='undefined' && document.body && !document.body.classList.contains('modal-open')) return; // user closed the preview before the delayed auto-print fired
  const h = mstEnsureGenerated(c.from,c.to);
  h.printedAt = nowStamp(); h.printedCount += c.count;
  logAudit('MONTHLY_STATEMENTS_PRINTED', h.label+': print dialog opened for '+(c.kind==='all'?'all members':(c.kind==='consolidated'?'consolidated statement':'member '+c.memberId))+' (this records that printing was started, not that anything was sent)');
  saveDB();
  if(typeof window.print==='function') window.print();
}
// Print All Members — validates first; if critical issues exist the user can view them or print anyway.
function mstPrintAll(){
  const u = mstUI();
  if(!mstValidDate(u.from) || !mstValidDate(u.to) || u.from>u.to){ flash('error','Select a valid From and To date first.'); render(); return; }
  const v = mstValidate(u.from,u.to);
  if(!v.critical.length){ mstOpenDoc('all','',true); return; }
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>${aiT('Review Required Before Printing','प्रिंट से पहले समीक्षा आवश्यक')}</h3>
    <div class="msg err">${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))}</div>
    <div id="mstErrList" style="display:none">${tbl([aiT('Check','जाँच'),aiT('Problem','समस्या')], v.critical.map(i=>[esc(i.label), esc(i.detail)]))}</div>
    <p class="hint">${aiT('The app never alters data to make a statement tally. Fix the items, or print anyway — the printout will carry the warning.','ऐप विवरण मिलाने के लिए कभी डेटा नहीं बदलता। इन्हें ठीक करें, या फिर भी प्रिंट करें — प्रिंट में चेतावनी रहेगी।')}</p>
    <div class="row"><button class="btn secondary" onclick="document.getElementById('mstErrList').style.display='block'">${aiT('View Errors','त्रुटियाँ देखें')}</button><button class="btn danger" onclick="closeModal();mstOpenDoc('all','',true,true)">${aiT('Print Anyway','फिर भी प्रिंट करें')}</button><button class="btn secondary" onclick="closeModal()">${aiT('Cancel','रद्द करें')}</button></div>`);
}
function mstGenerateClick(){
  const u = mstUI();
  if(!mstValidDate(u.from) || !mstValidDate(u.to) || u.from>u.to){ flash('error','Select a valid From and To date first.'); render(); return; }
  const h = mstGenerate(u.from,u.to);
  flash(h.checksPassed?'ok':'warn', 'Monthly statements generated for '+h.label+' — '+h.members+' member statement(s) + consolidated. Accounting checks '+(h.checksPassed?'passed.':'found '+h.criticalCount+' critical item(s) — review before printing.')); render();
}
function mstMarkSentClick(){ if(confirm('Mark these statements as SENT to members? Do this only after you have actually sent/handed them over. Printing or sharing alone does not count as sent.')) markMonthlyStatementsSent(); }
function mstTabsHTML(mode){
  return `<div class="row no-print" style="margin-bottom:8px"><button class="btn small ${mode==='members'?'':'secondary'}" onclick="go('monthlystatements')">${aiT('Member Statements','सदस्य विवरण')}</button><button class="btn small ${mode==='consolidated'?'':'secondary'}" onclick="go('consolidatedstatement')">${aiT('Consolidated Monthly Statement','समेकित मासिक विवरण')}</button></div>`;
}
function mstSelectorHTML(){
  const u = mstUI(); const fys = financialYearsAvailable();
  const months = mstSelectableMonths().filter(ym=>!u.fy || String(fyStartYearOf(mstMonthBounds(ym).from))===u.fy);
  return `<div class="card no-print"><div class="row">
    <div class="field"><label>Financial Year</label><select onchange="mstSetFY(this.value)">${fys.map(y=>`<option value="${y.value}" ${u.fy===y.value?'selected':''}>${esc(y.label)}</option>`).join('')}</select></div>
    <div class="field"><label>Month</label><select onchange="mstSetMonth(this.value)">${u.ym?'':'<option value="" selected>Custom range</option>'}${months.map(ym=>`<option value="${ym}" ${u.ym===ym?'selected':''}>${esc(mstMonthLabel(ym))}</option>`).join('')}</select></div>
    <div class="field"><label>From Date</label><input type="date" value="${esc(u.from)}" onchange="mstSetDate('from',this.value)"></div>
    <div class="field"><label>To Date</label><input type="date" value="${esc(u.to)}" onchange="mstSetDate('to',this.value)"></div></div>
    <p class="hint" style="margin:6px 0 0">Statements are produced strictly as at the period end: Opening = balance on the day before From; Closing = balance at To. Today's balances are never used. Default is the previous completed month.</p></div>`;
}
function mstHistoryHTML(){
  const hist = (DB.statementHistory||[]).slice().sort((a,b)=>a.from<b.from?1:-1);
  if(!hist.length) return `<div class="card"><h3>Statement History</h3><div class="empty">No statements generated yet.</div></div>`;
  return `<div class="card no-print"><h3>Statement History</h3>${tbl(['Month','Members','Generated','Printed / Shared / Sent','Checks','Month Closed',''], hist.map(h=>[
    esc(h.label), String(h.members||0), esc(fmtDate((h.lastGeneratedAt||'').slice(0,10)))+(h.generatedCount>1?(' ('+h.generatedCount+'×)'):''),
    (h.printedAt?badge('Printed '+fmtDate(h.printedAt.slice(0,10)),'green'):badge('Not printed','grey'))+' '+(h.sharedAt?badge('Shared '+fmtDate(h.sharedAt.slice(0,10)),'green'):badge('Not shared','grey'))+' '+(h.sentAt?badge('Sent '+fmtDate(h.sentAt.slice(0,10)),'green'):badge('Not sent','grey')),
    (h.checksPassed?badge('Passed','green'):badge('Issues','red'))+(h.fingerprintChanged?' '+badge('Figures changed since first generated','amber'):''),
    h.closed?badge('Closed','green'):badge('Open','amber'),
    `<button class="btn small secondary" onclick="mstReopenHistory('${esc(h.from)}','${esc(h.to)}')">Open / Regenerate</button>`]))}
    <p class="hint">Only the record that a statement was generated, printed, shared or sent is kept here — the statements themselves are always regenerated from the ledger, so nothing is duplicated and no earlier accounting data is overwritten.</p></div>`;
}
function mstReopenHistory(from,to){ const u = mstUI(); u.from=from; u.to=to; const b=mstMonthBounds(from.slice(0,7)); u.ym=(from===b.from&&to===b.to)?from.slice(0,7):''; u.fy=String(fyStartYearOf(from)); go('monthlystatements'); }
function mstChecksBannerHTML(v){
  let h = '';
  if(v.critical.length) h += `<div class="msg err no-print"><b>${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))}</b><ul style="margin:6px 0 0 18px">${v.critical.map(i=>'<li>'+esc(i.label)+' — '+esc(i.detail)+'</li>').join('')}</ul></div>`;
  else h += `<div class="msg ok no-print">All critical accounting checks passed for this period.</div>`;
  if(v.warnings.length) h += `<div class="msg amber no-print">${v.warnings.map(i=>esc(i.label)+' — '+esc(i.detail)).join('<br>')}</div>`;
  return h;
}
function viewMonthlyStatements(){ return mstScreen('members'); }
function viewConsolidatedStatement(){ return mstScreen('consolidated'); }
function mstScreen(mode){
  const members = activeMembers(); const u = mstUI();
  const alreadySentThisMonth = DB.settings.lastMonthlyStatementsYM===monthKey(todayStr());
  let html = `<div class="section-title"><div><h2>Monthly Member Statements</h2><div class="hint">Month-wise Savings &amp; Loan Statement – Printable SHG Record</div></div></div>`;
  html += `<div class="msg info no-print">A printable monthly record for every member and for the whole SHG, generated straight from the books — nothing is entered twice. Workflow: Enter transactions → Validate → Reconcile → Close month → Generate Monthly Statements → Print/Share → Preserve record. WhatsApp and email each need one tap per member to actually send (no page without a server can deliver to someone else's phone or inbox on its own).</div>`;
  if(alreadySentThisMonth) html += `<div class="msg ok no-print">Already marked as sent for ${esc(monthKey(todayStr()))}. You can still resend to anyone below.</div>`;
  html += mstTabsHTML(mode);
  if(!members.length){ html += `<div class="card"><div class="empty">No active members yet.</div></div>`; return html; }
  html += mstSelectorHTML();
  if(!mstValidDate(u.from) || !mstValidDate(u.to) || u.from>u.to){ html += `<div class="msg err">Select a valid From and To date.</div>`; return html + mstHistoryHTML(); }
  const v = mstValidate(u.from,u.to);
  const h = mstHistEntry(u.from,u.to);
  html += mstChecksBannerHTML(v);
  html += `<div class="card no-print"><div class="row" style="justify-content:space-between;align-items:center">
    <span><b>${esc(mstPeriodLabel(u.from,u.to))}</b> · ${members.length} active member(s) · Statements: ${mstStatusBadges(h)}</span>
    <span class="row"><button class="btn small" onclick="mstGenerateClick()">Generate Monthly Statements</button>
    <button class="btn small secondary" onclick="mstPrintAll()">Print All Members – Monthly Statements</button>
    <button class="btn small secondary" onclick="mstOpenDoc('consolidated')">View Consolidated</button>
    <button class="btn small secondary" onclick="mstOpenDoc('consolidated','',true)">Print Consolidated</button>
    <button class="btn secondary small" onclick="mstMarkSentClick()">Mark This Month as Sent</button></span></div></div>`;
  if(mode==='consolidated'){
    html += `<div class="card stmt-screen-doc"><div class="stmt-doc">${mstPrintStyle(mstPeriodLabel(u.from,u.to))}${mstConsolidatedDocHTML(v.cons, v.controls)}</div></div>` + mstHistoryHTML();
    return html;
  }
  html += `<div class="card">${tbl(['Member','Mobile','Email','Opening Savings','Closing Savings','Loan O/S (closing)','Overdue (closing)','Statement','Send via WhatsApp','Send via Email'],
    v.mdata.filter(Boolean).map(d=>{
      const m = d.member, text = mstMemberText(d);
      const wa = waLink(m.mobile, text);
      const mail = mailtoLink(m.email, (DB.profile.name||'SHG')+' — Monthly Statement — '+mstPeriodLabel(d.from,d.to)+' — '+m.name, text);
      const overdue = mstR2(d.loans.reduce((a,l)=>a+l.inst.closeOverdue,0));
      return [esc(m.name), esc(m.mobile||'—'), esc(m.email||'—'), rightCell(rupee(d.savings.open)), rightCell(rupee(d.savings.close)), rightCell(rupee(d.position.loanPrincipal)), rightCell(overdue>0.5?rupee(overdue):'—'),
        `<button class="btn small secondary" onclick="mstOpenDoc('member','${esc(m.id)}')">View Statement</button> <button class="btn small secondary" onclick="mstOpenDoc('member','${esc(m.id)}',true)">Print Statement</button>`,
        wa ? `<a class="btn small secondary" href="${wa}" target="_blank" rel="noopener" onclick="mstNoteShared()">WhatsApp</a>` : `<span class="hint">No mobile on file</span>`,
        mail ? `<a class="btn small secondary" href="${mail}" onclick="mstNoteShared()">Email</a>` : `<span class="hint">No email on file</span>`];
    }))}</div>`;
  html += `<p class="hint no-print">WhatsApp/Email carry a short summary only. The printed statement is built separately from the ledger and is always the complete record.</p>`;
  html += mstHistoryHTML();
  return html;
}

// Single place that builds export rows for every module, using internal field names.
// Both the plain Reports export and the LokOS-mapped export read from here, so the two
// can never drift apart or show conflicting figures.
function buildExportData(kind){
  if(kind==='members') return {headers:['MemberID','Name','FatherHusband','Mobile','Village','DOJ','Status'],
    rows: DB.members.map(m=>[m.id,m.name,m.fatherHusband,m.mobile,m.village,m.doj,m.status])};
  if(kind==='savings') return {headers:['MemberID','Name','ClosingSavingsBalance'],
    rows: activeMembers().map(m=>[m.id,m.name,memberSavingsBalance(m.id).toFixed(2)])};
  if(kind==='loans') return {headers:['LoanID','MemberID','Member','Purpose','Principal','InterestRate','InterestMethod','Instalments','Frequency','OutstandingPrincipal','InterestDue','Status','NextDueDate'],
    rows: DB.loans.map(l=>{ const due = memberDueInfos(l.memberId, todayStr()).find(d=>d.loan.id===l.id);
      return [l.id,l.memberId,memberName(l.memberId),l.purpose||'',l.principal,l.interestRate,l.interestMethod||'flat',l.instalments,l.frequency||'Monthly',
        loanOutstanding(l.id).principal.toFixed(2), due?due.totalInterestDue.toFixed(2):'0.00', l.status,l.nextDueDate]; })};
  if(kind==='cif') return {headers:['CIFID','Date','Source','Amount','Rate','InterestMethod','Instalments','Frequency','OutstandingLiability','InterestPaid','Status'],
    rows: DB.cif.map(c=>[c.id,c.date,c.source,c.amount,c.rate,c.interestMethod||'reducing',c.period,c.frequency||'Monthly',cifTrancheOutstanding(c.id).toFixed(2),cifInterestPaidTotal(c.id).toFixed(2),c.status||'Active'])};
  if(kind==='revolvingfund') return {headers:['Date','Source','Amount','Rate','PeriodMonths','OutstandingLiability'],
    rows: DB.revolvingFund.map(c=>[c.date,c.source,c.amount,c.rate,c.period,revolvingFundOutstanding().toFixed(2)])};
  if(kind==='bankloans') return {headers:['FacilityID','LoanAccountNo','Type','SanctionDate','SanctionedAmount','Utilised','NotUtilised','OutstandingPayable','Rate','Status'],
    rows: DB.bankLoans.map(b=>{ const utilised=bankLoanUtilised(b.id); return [b.id,b.loanAccountNo||'',b.type,b.sanctionDate,b.sanctionedAmount,utilised.toFixed(2),
      Math.max(0,b.sanctionedAmount-utilised).toFixed(2), bankLoanOutstanding(b.id).toFixed(2), b.rate, b.status]; })};
  if(kind==='attendance') return {headers:['MeetingDate','MemberID','Member','Present'],
    rows: DB.meetings.flatMap(mt=>activeMembers().map(m=>[mt.date,m.id,memberName(m.id), (mt.presentIds||[]).includes(m.id)?'Yes':'No']))};
  if(kind==='trialbalance'){ const tb = generateTrialBalance(); return {headers:['AccountHead','Debit','Credit'], rows: tb.rows.map(r=>[r.label, r.dr.toFixed(2), r.cr.toFixed(2)])}; }
  if(kind==='grading'){ const hist = Object.values(DB.grading.history).sort((a,b)=>a.ym<b.ym?-1:1);
    return {headers:['Month','PerformanceGrade','Score','DataQuality','FrameworkVersion'],
      rows: hist.map(h=>[h.ym, h.gradePending?'Pending':h.grade, h.overall.toFixed(1), h.dqStatus, h.ruleVersion])}; }
  if(kind==='dataquality'){ const issues = runDataQuality();
    return {headers:['Severity','Issue'], rows: issues.map(i=>[i.sev==='red'?'Critical':'Warning', i.text])}; }
  return {headers:['Date','VoucherNo','Type','Debit','Credit','Amount','MemberID','Narration'],
    rows: DB.transactions.map(t=>[t.date,t.voucherNo,t.type,t.debit,t.credit,t.amount,t.memberId,t.narration])};
}
function exportCSV(kind){
  const {headers, rows} = buildExportData(kind);
  downloadFile(kind+'_export.csv', toCSV(headers, rows));
  logAudit('EXPORT', kind+' CSV exported');
}
// LokOS-ready export: validates first, relabels headers through the configurable field
// mapping, and never exports silently over unresolved critical data-quality issues.
function generateLokOSExport(kind){
  const issues = runDataQuality();
  const red = issues.filter(i=>i.sev==='red');
  if(red.length>0){
    openModal(`<button class="close" onclick="closeModal()">×</button><h3>Export Blocked</h3>
      <div class="msg err">Export blocked — data quality issues require correction. ${red.length} critical issue${red.length>1?'s':''} must be resolved before a LokOS-ready export can be generated.</div>
      ${tbl(['Issue'], red.map(i=>[esc(i.text)]))}
      <div class="row" style="margin-top:10px"><button class="btn secondary" onclick="closeModal();go('dataquality')">Open Data Quality Check</button><button class="btn secondary" onclick="closeModal()">Close</button></div>`);
    logAudit('LOKOS_EXPORT_BLOCKED', kind+' export blocked — '+red.length+' critical data-quality issue(s)');
    return;
  }
  const {headers, rows} = buildExportData(kind);
  const map = DB.lokosMapping[kind];
  const mappedHeaders = map ? headers.map(h=>{ const f = map.find(x=>x.internal===h); return f ? f.lokos : h; }) : headers;
  downloadFile(kind+'_lokos_export.csv', toCSV(mappedHeaders, rows));
  logAudit('LOKOS_EXPORT', kind+' LokOS-mapped CSV exported — data quality was clean');
}

/* ============================================================ MONTH-END CLOSING */
// Runs every reconciliation check (data validation, Trial Balance, cash/bank, loans, CIF,
// savings, data quality) before allowing a month to be locked, matching item 18. This is the
// single place a month actually gets closed — the quick "Close Period" control in Settings
// remains for convenience but performs the same underlying closeMonth() function.
function monthClosingChecklist(ym){
  const from = ym+'-01';
  const [y,m] = ym.split('-').map(Number);
  const to = ym+'-'+String(new Date(y,m,0).getDate()).padStart(2,'0');
  const tb = generateTrialBalance();
  const dq = runDataQuality();
  const dqRed = dq.filter(i=>i.sev==='red').length, dqAmber = dq.filter(i=>i.sev==='amber').length;
  const monthHasMeeting = DB.meetings.some(mt=>mt.date>=from && mt.date<=to);
  return [
    {label:'Trial Balance', ok: tb.diff===0, detail: tb.diff===0?'Debit = Credit':'Mismatch of '+rupee(Math.abs(tb.diff))},
    {label:'Cash reconciliation', ok: accountBalance('CASH')>=0, detail: rupee(accountBalance('CASH'))},
    {label:'Bank reconciliation', ok: accountBalance('BANK')>=0, detail: rupee(accountBalance('BANK'))},
    {label:'Loan sub-ledger', ok: DB.loans.every(l=>loanOutstanding(l.id).principal>=-0.5), detail: DB.loans.length+' loan(s) checked'},
    {label:'CIF reconciliation', ok: accountBalance('CIF')>=0, detail: rupee(accountBalance('CIF'))},
    {label:'Savings ledger', ok: activeMembers().every(mem=>memberSavingsBalance(mem.id)>=-0.5), detail: activeMembers().length+' member(s) checked'},
    {label:'Meeting recorded this month', ok: monthHasMeeting, detail: monthHasMeeting?'Yes':'No meeting found for '+ym, warnOnly:true},
    {label:'Data Quality', ok: dqRed===0, detail: dqRed+' critical, '+dqAmber+' warning(s)'}
  ];
}
function closeMonth(ym, override){
  const checklist = monthClosingChecklist(ym);
  const criticalFails = checklist.filter(c=>!c.ok && !c.warnOnly);
  if(criticalFails.length && !override){
    return {ok:false, checklist, reason:'critical'};
  }
  if(!DB.closedPeriods.includes(ym)) DB.closedPeriods.push(ym);
  const g = saveGradeSnapshot(ym, true);
  logAudit('MONTH_CLOSE', ym+' closed'+(criticalFails.length?' with authorised override ('+criticalFails.length+' unresolved item(s))':'')+' — grade '+(g.gradePending?'Pending':g.grade));
  return {ok:true, checklist, grade:g};
}
function viewMonthClosing(){
  let html = `<div class="section-title"><h2>Month-End Closing</h2></div>`;
  html += `<div class="msg info">Closing a month validates every ledger, locks it against accidental editing, and permanently saves that month's grading snapshot. Corrections after closing are always made by reversal, never by silent editing.</div>`;
  const ym = monthKey(todayStr());
  html += `<div class="card"><h3>Close ${ym}</h3><div id="closingChecklist"></div>
    <div class="row" style="margin-top:10px">
      <button class="btn" onclick="runMonthClose('${ym}', false)">Run Closing Checklist</button>
    </div></div>`;
  html += `<div class="card"><h3>Closed Periods</h3>${DB.closedPeriods.length ? tbl(['Month','Grade at Closing','Monthly Statements',''],
    DB.closedPeriods.slice().sort().reverse().map(p=>{
      const h = DB.grading.history[p];
      const b = mstMonthBounds(p); const sh = mstHistEntry(b.from,b.to);
      const stText = sh ? (sh.sentAt?'Sent':(sh.sharedAt?'Shared':(sh.printedAt?'Printed':'Generated'))) : 'Ready';
      return [p, h ? (h.gradePending?'Pending':h.grade)+' ('+h.overall.toFixed(1)+'%)' : '—',
        `${badge('Monthly Statements: '+stText, sh?'green':'amber')} <button class="btn small secondary" onclick="mstOpenFor('${p}')">${sh?'Open Statements':'Generate Monthly Statements'}</button>`,
        `<button class="btn small secondary" onclick="reopenPeriodFrom('closing','${p}')">Reopen</button>`];
    })) : `<div class="empty">No months closed yet.</div>`}</div>`;
  setTimeout(()=>runMonthClose(ym,false),0);
  return html;
}
function renderChecklist(ym, checklist){
  const el = document.getElementById('closingChecklist');
  if(!el) return;
  const criticalFails = checklist.filter(c=>!c.ok && !c.warnOnly);
  el.innerHTML = checklist.map(c=>`<div class="qcard" style="margin-bottom:6px"><span class="dot ${c.ok?'green':(c.warnOnly?'amber':'red')}"></span><b>${esc(c.label)}</b> — ${esc(c.detail)}</div>`).join('')
    + (criticalFails.length ?
        `<div class="msg err" style="margin-top:8px">${criticalFails.length} critical item(s) failed. Resolve them, or close with an authorised override (recorded in the audit trail).</div>
         <button class="btn danger" style="margin-top:6px" onclick="runMonthClose('${ym}', true)">Close Anyway (Authorised Override)</button>`
      : `<div class="msg ok" style="margin-top:8px">All critical checks passed.</div>
         <button class="btn" style="margin-top:6px" onclick="doCloseMonth('${ym}', false)">Confirm & Close ${esc(ym)}</button>`);
}
function runMonthClose(ym, allowOverride){
  const checklist = monthClosingChecklist(ym);
  renderChecklist(ym, checklist);
  if(allowOverride){
    const criticalFails = checklist.filter(c=>!c.ok && !c.warnOnly);
    if(criticalFails.length && confirm('Close '+ym+' with '+criticalFails.length+' unresolved critical item(s)? This will be recorded in the audit trail as an authorised override.')){
      doCloseMonth(ym, true);
    }
  }
}
function doCloseMonth(ym, override){
  const result = closeMonth(ym, override);
  if(!result.ok){ flash('error','Cannot close '+ym+' — critical checks failed. Resolve them or use the authorised override.'); render(); return; }
  flash('ok', ym+' closed. Grade: '+(result.grade.gradePending?'Pending':result.grade.grade)+'. Monthly Statements: Ready — open Monthly Member Statements to generate them.');
  render();
}
function reopenPeriodFrom(fromRoute, ym){
  if(!confirm('Reopen '+ym+'? This allows further postings and edits in this period.')) return;
  DB.closedPeriods = DB.closedPeriods.filter(p=>p!==ym);
  logAudit('REOPEN_PERIOD', ym+' reopened');
  flash('ok', ym+' reopened.');
  ROUTE = fromRoute; render();
}

/* ============================================================ AUDIT TRAIL */
function viewAudit(){
  let html = `<div class="section-title"><h2>Audit Trail</h2></div>`;
  html += `<div class="card">${DB.auditLog.length ? tbl(['When','User','Role','Action','Details'],
    DB.auditLog.slice(0,500).map(a=>[fmtDate(a.ts.slice(0,10))+' '+a.ts.slice(11,16), esc(a.user), esc(a.role), esc(a.action), esc(a.details)])) :
    `<div class="empty">No activity recorded yet.</div>`}</div>`;
  return html;
}

/* ============================================================ REPORTS */
const REPORT_LIST = [
  {id:'members', label:'Member Register'},
  {id:'savings', label:'Members Savings Register'},
  {id:'loans', label:'Members Loan Register'},
  {id:'cif', label:'CIF Statement'},
  {id:'revolvingfund', label:'Revolving Fund Statement'},
  {id:'bankloans', label:'Bank Loan to SHG (TL/CC) Statement'},
  {id:'attendance', label:'Attendance Register'},
  {id:'transactions', label:'Transactions Register'},
  {id:'trialbalance', label:'Trial Balance'},
  {id:'grading', label:'SHG Performance (Grading) Report'},
  {id:'dataquality', label:'Data Quality Report'}
];
function viewReports(){
  let html = `<div class="section-title"><h2>Reports</h2></div><div class="card">`;
  REPORT_LIST.forEach(r=>{ html += `<div class="row" style="margin-bottom:6px"><button class="btn secondary" onclick="exportCSV('${r.id}')">${esc(r.label)} (CSV)</button><button class="btn secondary small" onclick="shareReportCSV('${r.id}','${esc(r.label)}')">Share</button></div>`; });
  html += `<div class="hint" style="margin-top:8px">Use your browser's Print (Ctrl/Cmd+P) on any screen — Cash Book, Ledger, Balance Sheet, Loan Schedule, Meeting register and others — to save a PDF copy for records or audit. LokOS-mapped exports with a readiness check are under LokOS Data Readiness & Export.</div></div>`;
  return html;
}
function shareReportCSV(kind, label){
  const {headers, rows} = buildExportData(kind);
  shareFile(kind+'_export.csv', toCSV(headers, rows), 'text/csv', (DB.profile.name||'SHG')+' — '+label);
}

/* ============================================================ REGISTERS (PRINTABLE) */
// "Other registers required as per guidelines" are not separate data stores — they are views
// over the same transactions/meetings/loans this app already records, filtered to a chosen
// period and laid out the way a register is normally kept, then printed via the browser's own
// Print (window.print()); the print CSS in <style> hides the sidebar/topbar/controls so only
// the register itself is printed.
// The 15 standard Books/Registers every DAY-NRLM SHG is expected to maintain (per the usual
// SHG book-keeping checklist used by SRLMs/banks), numbered to match that checklist so a field
// functionary can find the one they're asked for at a glance. A few registers this app already
// kept for other reasons (plain Meeting Register, Attendance, Interest, the old combined Pass
// Book) are still useful and are kept available under "Additional Registers" below, even though
// they aren't one of the 15 — nothing that used to work is removed, only reorganised.
const REGISTER_LIST = [
  {grp:'Standard SHG Books / Registers'},
  {id:'members', label:'1. Members Register'},
  {id:'minutes', label:'2. Minutes Book'},
  {id:'savings', label:'3. Savings Register'},
  {id:'loan', label:'4. Internal Loan Register'},
  {id:'repayment', label:'5. Loan Repayment Register'},
  {id:'cashbook', label:'6. Cash Book'},
  {id:'bankbook', label:'7. Bank Book / Bank Register'},
  {id:'ledger', label:'8. General Ledger'},
  {id:'memberledger', label:'9. Member-wise Ledger'},
  {id:'assets', label:'10. Stock/Asset Register'},
  {id:'receiptspayments', label:'11. Receipts & Payments Account'},
  {id:'incomeexpenditure', label:'12. Income & Expenditure Account'},
  {id:'trialbalance', label:'13. Trial Balance'},
  {id:'balancesheet', label:'14. Balance Sheet'},
  {id:'loancif', label:'15. Loan/CIF Register'},
  {grp:'Additional Registers'},
  {id:'meeting', label:'Meeting Register'},
  {id:'attendance', label:'Attendance Register'},
  {id:'interest', label:'Interest Register'},
  {id:'passbook', label:'Individual Pass Book (Savings + Loan, combined)'},
  {id:'actionpoints', label:'Action Points / Follow-up Tracker'}
];
// Registers that describe the SHG as of a point in time (a membership list, a position
// statement) rather than activity within a date range — the Period selector is hidden for these,
// and they always work off "to" (today, or the chosen year/month-end/custom end date) alone.
// Action points are a status list (open/completed), not period activity, so it belongs here too.
const REGISTERS_AS_ON = ['members','assets','trialbalance','balancesheet','actionpoints'];
// -- Action Points / Follow-up Tracker: every decision/action point raised across all meetings,
// newest first — the "action-point summary" referred to in the meeting-module enhancement spec,
// sharable via the same Print/Share/WhatsApp/Email mechanism as every other register. Not derived
// from, or posted to, the accounting ledger — purely a follow-up tracking list.
function registerActionPointsRows(){
  return (DB.actionPoints||[]).slice().sort((a,b)=>(a.createdDate||'')<(b.createdDate||'')?1:-1).map(ap=>{
    const mt = DB.meetings.find(m=>m.id===ap.meetingId);
    return [mt?fmtDate(mt.date):'—', esc(ap.topic||'—'), esc(ap.decision||'—'), esc(ap.responsible||'—'),
      ap.targetDate?fmtDate(ap.targetDate):'—', badge(ap.status, ap.status==='Completed'?'green':'amber')];
  });
}
function registersUI(){
  if(!window.__reg){ const to = todayStr();
    window.__reg = { period:'month', month: to.slice(0,7), year: to.slice(0,4), from: to.slice(0,8)+'01', to,
      register:'members', passMember: (DB.members[0]&&DB.members[0].id)||'' };
  }
  return window.__reg;
}
function registerSelectOptionsHTML(w){
  let out = '', openGroup = false;
  REGISTER_LIST.forEach(r=>{
    if(r.grp){ if(openGroup) out += '</optgroup>'; out += `<optgroup label="${esc(r.grp)}">`; openGroup = true; }
    else out += `<option value="${r.id}" ${w.register===r.id?'selected':''}>${esc(r.label)}</option>`;
  });
  if(openGroup) out += '</optgroup>';
  return out;
}
function registersPeriodRange(){
  const w = registersUI();
  let from, to, label;
  if(w.period==='month'){
    from = w.month+'-01';
    const d = new Date(w.month+'-01T00:00:00'); const last = new Date(d.getFullYear(), d.getMonth()+1, 0);
    to = last.toISOString().slice(0,10);
    label = 'Month: '+w.month;
  } else if(w.period==='year'){
    from = w.year+'-01-01'; to = w.year+'-12-31'; label = 'Year: '+w.year;
  } else {
    from = w.from; to = w.to; label = 'Period: '+fmtDate(w.from)+' to '+fmtDate(w.to);
  }
  return {w, from, to, label};
}
function updateRegField(field, val){ registersUI()[field] = val; render(); }
function registerMeetingRows(from,to){
  return DB.meetings.filter(mt=>mt.date>=from && mt.date<=to).sort((a,b)=>a.date<b.date?-1:1).map(mt=>{
    const coll = (mt.totals&&mt.totals.savings||0)+(mt.totals&&mt.totals.repayment||0);
    return [fmtDate(mt.date), esc(mt.place||'—'), mt.present+' / '+mt.totalMembers,
      (mt.totalMembers? Math.round(mt.present/mt.totalMembers*100):0)+'%',
      rightCell(rupee(coll)), rightCell(rupee(mt.totals&&mt.totals.expenses||0)), mt.minutes&&mt.minutes.length?mt.minutes.length+' item(s)':'—'];
  });
}
function registerAttendanceRows(from,to){
  return DB.meetings.filter(mt=>mt.date>=from && mt.date<=to).sort((a,b)=>a.date<b.date?-1:1).map(mt=>{
    const present = (mt.presentIds||[]).map(memberName).join(', ')||'—';
    const absent = (mt.absentIds||[]).map(memberName).join(', ')||'—';
    return [fmtDate(mt.date), mt.present+' / '+mt.totalMembers, esc(present), esc(absent)];
  });
}
function registerSavingsRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_SAVINGS')
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>[fmtDate(t.date), t.voucherNo, esc(memberName(t.memberId)), rightCell(rupee(t.amount)), esc(t.narration||'')]);
}
function registerLoanRows(from,to){
  return DB.loans.filter(l=>l.disbursementDate>=from && l.disbursementDate<=to).sort((a,b)=>a.disbursementDate<b.disbursementDate?-1:1)
    .map(l=>[l.id, fmtDate(l.disbursementDate), esc(memberName(l.memberId)), esc(l.purpose||'—'), rightCell(rupee(l.principal)),
      l.interestRate+'%', rightCell(rupee(loanOutstanding(l.id).principal)), badge(l.status, l.status==='Closed'?'grey':'green')]);
}
function registerRepaymentRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && (t.type==='Loan Repayment'||t.type==='Interest Received'))
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>[fmtDate(t.date), t.voucherNo, esc(memberName(t.memberId)), t.loanId||'—', t.type==='Loan Repayment'?rightCell(rupee(t.amount)):'',
      t.type==='Interest Received'?rightCell(rupee(t.amount)):'', esc(t.narration||'')]);
}
function registerInterestRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && (t.credit==='INTEREST_INCOME'||t.credit==='BANK_INTEREST'||t.debit==='EXP_Interest Paid'))
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>[fmtDate(t.date), t.voucherNo, t.credit==='INTEREST_INCOME'?'Interest Received — Internal Lending':(t.credit==='BANK_INTEREST'?'Interest Earned — Bank Deposits':'Interest Paid'),
      t.memberId?esc(memberName(t.memberId)):'—', rightCell(rupee(t.amount)), esc(t.narration||'')]);
}
function registerBookRows(code, from, to){
  let bal = 0;
  const rows = [];
  DB.transactions.filter(t=>(t.debit===code||t.credit===code) && t.date<from).sort((a,b)=>a.date<b.date?-1:1)
    .forEach(t=>{ bal += t.debit===code? t.amount : -t.amount; });
  const opening = bal;
  DB.transactions.filter(t=>(t.debit===code||t.credit===code) && t.date>=from && t.date<=to).sort((a,b)=>a.date<b.date?-1:1)
    .forEach(t=>{
      const isDr = t.debit===code; bal += isDr? t.amount : -t.amount;
      rows.push([fmtDate(t.date), t.voucherNo, esc(t.narration||t.type), isDr?rightCell(rupee(t.amount)):'', !isDr?rightCell(rupee(t.amount)):'', rightCell(rupee(bal))]);
    });
  return {opening, closing:bal, rows};
}
function registerLedgerRows(from,to){
  return allLedgerCodes().map(c=>{
    // period movement: filter manually since ledgerMovement only supports upToDate/fromDate as inclusive bounds
    let dr=0, cr=0, openDr=0, openCr=0;
    DB.transactions.forEach(t=>{
      if(t.debit!==c && t.credit!==c) return;
      if(t.date<from){ if(t.debit===c) openDr+=t.amount; if(t.credit===c) openCr+=t.amount; return; }
      if(t.date>to) return;
      if(t.debit===c) dr+=t.amount; if(t.credit===c) cr+=t.amount;
    });
    const type = accountType(c); const normalDebit = (type==='asset'||type==='expense');
    const opening = normalDebit ? openDr-openCr : openCr-openDr;
    const closing = opening + (normalDebit ? dr-cr : cr-dr);
    return {code:c, label:accountLabel(c), opening, dr, cr, closing};
  }).filter(r=>r.opening||r.dr||r.cr||r.closing);
}
// -- Register 1: Members Register — full details of every member, as of today; not period-wise,
// since who the members are isn't something that happens "within" a date range. --
function registerMembersRows(){
  return DB.members.map(m=>[m.id, esc(m.name), esc((m.relation||'W/o')+' '+(m.fatherHusband||'—')),
    esc(m.gender||'—'), esc(m.mobile||'—'), esc(m.village||'—'), fmtDate(m.doj), badge(m.status, m.status==='Active'?'green':'grey')]);
}
// -- Register 2: Minutes Book — the actual proceedings/decisions recorded against each meeting
// (not just attendance/collection totals, which the separate Meeting Register already covers). --
function registerMinutesRows(from,to){
  return DB.meetings.filter(mt=>mt.date>=from && mt.date<=to).sort((a,b)=>a.date<b.date?-1:1).map(mt=>{
    // Decision/Responsible/Target/Status are newer, optional fields — appended only when present,
    // so a meeting posted before they existed still renders exactly as it always did.
    const decisions = (mt.minutes&&mt.minutes.length)
      ? mt.minutes.map((a,i)=>{
          let line = (i+1)+'. '+esc(a.topic||'(untitled)')+(a.discussion?' — '+esc(a.discussion):'');
          if(a.decision) line += ' | Decision: '+esc(a.decision);
          if(a.responsible) line += ' | Responsible: '+esc(a.responsible);
          if(a.targetDate) line += ' | Target: '+fmtDate(a.targetDate);
          if(a.status) line += ' | Status: '+esc(a.status);
          return line;
        }).join('<br>')
      : '—';
    return [fmtDate(mt.date), esc(mt.place||'—'), mt.present+' / '+mt.totalMembers, decisions+(mt.nextMeetingDate?('<br><b>Next Meeting:</b> '+fmtDate(mt.nextMeetingDate)):'')];
  });
}
// -- Register 11: Receipts & Payments Account — every transaction that actually brought money
// into, or took money out of, Cash/Bank/UPI from/to an outside party (member, bank, VO/CLF,
// vendor, ...). A transfer between two of the SHG's own fund accounts (Cash→Bank, say) is neither
// a receipt nor a payment in this sense, so it's excluded here exactly as the existing Financial
// Statements screen already does for its own Receipts & Payments summary. --
function registerReceiptsPaymentsRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to &&
      ((FUND_ACCOUNTS.includes(t.debit) && !FUND_ACCOUNTS.includes(t.credit)) || (FUND_ACCOUNTS.includes(t.credit) && !FUND_ACCOUNTS.includes(t.debit))))
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>{
      const isReceipt = FUND_ACCOUNTS.includes(t.debit);
      return [fmtDate(t.date), t.voucherNo, esc(t.narration||t.type), isReceipt?rightCell(rupee(t.amount)):'', !isReceipt?rightCell(rupee(t.amount)):''];
    });
}
function registerReceiptsPaymentsTotals(from,to){
  let receipts=0, payments=0;
  DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to).forEach(t=>{
    if(FUND_ACCOUNTS.includes(t.debit) && !FUND_ACCOUNTS.includes(t.credit)) receipts += t.amount;
    if(FUND_ACCOUNTS.includes(t.credit) && !FUND_ACCOUNTS.includes(t.debit)) payments += t.amount;
  });
  return {receipts: Math.round(receipts*100)/100, payments: Math.round(payments*100)/100};
}
// -- Register 12: Income & Expenditure Account, ICAI horizontal Dr/Cr format — the same figures
// and layout as the Financial Statements screen's own Income & Expenditure block, factored out
// here so it can be generated for any chosen period, not only the current financial year. --
function incomeExpenditureLines(from,to){
  const codes = allLedgerCodes();
  const expenseLines = codes.filter(c=>accountType(c)==='expense').map(c=>{
    const amt = Math.round((ledgerMovement(c,{fromDate:from,upToDate:to}).dr - ledgerMovement(c,{fromDate:from,upToDate:to}).cr)*100)/100;
    return {label:accountLabel(c), amt};
  }).filter(x=>x.amt>0);
  const incomeLines = codes.filter(c=>accountType(c)==='income').map(c=>{
    const amt = Math.round((ledgerMovement(c,{fromDate:from,upToDate:to}).cr - ledgerMovement(c,{fromDate:from,upToDate:to}).dr)*100)/100;
    return {label:accountLabel(c), amt};
  }).filter(x=>x.amt>0);
  const totalExpenditure = Math.round(expenseLines.reduce((s,x)=>s+x.amt,0)*100)/100;
  const totalIncome = Math.round(incomeLines.reduce((s,x)=>s+x.amt,0)*100)/100;
  return {expenseLines, incomeLines, totalExpenditure, totalIncome, surplus: Math.round((totalIncome-totalExpenditure)*100)/100};
}
function incomeExpenditureTableHTML(from,to){
  const {expenseLines, incomeLines, totalExpenditure, surplus} = incomeExpenditureLines(from,to);
  const drRows = expenseLines.map(x=>['To '+x.label, rightCell(rupee(x.amt))]);
  const crRows = incomeLines.map(x=>['By '+x.label, rightCell(rupee(x.amt))]);
  if(surplus>0) drRows.push(['To Excess of Income over Expenditure (transferred to Capital Fund)', rightCell('<b>'+rupee(surplus)+'</b>')]);
  if(surplus<0) crRows.push(['By Excess of Expenditure over Income (transferred to Capital Fund)', rightCell('<b>'+rupee(Math.abs(surplus))+'</b>')]);
  const ieTotal = Math.round((totalExpenditure + Math.max(0,surplus))*100)/100;
  while(drRows.length<crRows.length) drRows.push(['','']);
  while(crRows.length<drRows.length) crRows.push(['','']);
  let html = `<div class="tablewrap"><table><thead><tr><th>Expenditure</th><th>Amount</th><th>Income</th><th>Amount</th></tr></thead><tbody>
    ${drRows.map((r,i)=>`<tr><td>${esc(r[0])}</td><td class="num">${r[1]?r[1].slice(3):''}</td><td>${esc(crRows[i][0])}</td><td class="num">${crRows[i][1]?crRows[i][1].slice(3):''}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td class="num"><b>${rupee(ieTotal)}</b></td><td><b>Total</b></td><td class="num"><b>${rupee(ieTotal)}</b></td></tr>
  </tbody></table></div>`;
  if(!expenseLines.length && !incomeLines.length) html += `<div class="empty">No income or expenditure recorded for this period.</div>`;
  return html;
}
// -- Register 14: Balance Sheet, ICAI horizontal Liabilities/Assets format — same figures and
// layout as the Financial Statements screen's own Balance Sheet, factored out so it can be
// printed/shared on its own, as the standalone register it is under SHG book-keeping norms. --
// Raw figures behind the Balance Sheet, with no HTML in them — shared by balanceSheetTableHTML()
// (for the printed/on-screen table) and the Balance Sheet register's plain-text Share payload, so
// the two can never drift out of sync with each other.
function balanceSheetData(to){
  const cash = accountBalance('CASH'), bank = accountBalance('BANK'), upi = accountBalance('UPI');
  const loansOut = DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
  const otherAssets = accountBalance('OTHER_ASSETS');
  const corpus = calculateCorpus();
  const savings = corpus.savings, cif = corpus.cif, capitalFund = corpus.capitalFund, revolvingFund = corpus.revolvingFund;
  const otherLiab = accountBalance('OTHER_LIABILITIES');
  const bankTL = accountBalance('BANK_TL'), bankCC = accountBalance('BANK_CC');
  const assetRows = [
    ['Cash in Hand', cash], ['Bank Balance', bank], ['UPI Balance', upi],
    ['Loans to Members (Outstanding)', loansOut], ['Other Assets', otherAssets]
  ];
  const liabRows = [
    ['Capital Fund / General Fund', capitalFund], ['Community Investment Fund (CIF)', cif],
    ['Revolving Fund (RF)', revolvingFund], ['Members Savings', savings],
    ['Bank Term Loan (TL) Payable', bankTL], ['Bank Cash Credit (CC) Payable', bankCC],
    ['Other Liabilities', otherLiab]
  ];
  const totalAssets = Math.round((cash+bank+upi+loansOut+otherAssets)*100)/100;
  const totalLiabilities = Math.round((capitalFund+cif+revolvingFund+savings+bankTL+bankCC+otherLiab)*100)/100;
  return {assetRows, liabRows, totalAssets, totalLiabilities, diff: Math.round((totalAssets-totalLiabilities)*100)/100};
}
function balanceSheetTableHTML(to){
  const {assetRows, liabRows, totalAssets, totalLiabilities, diff} = balanceSheetData(to);
  let liabDisplay = liabRows.map(r=>[r[0], rightCell(rupee(r[1]))]), assetDisplay = assetRows.map(r=>[r[0], rightCell(rupee(r[1]))]);
  while(liabDisplay.length<assetDisplay.length) liabDisplay.push(['','']);
  while(assetDisplay.length<liabDisplay.length) assetDisplay.push(['','']);
  let html = `<div class="tablewrap"><table><thead><tr><th>Liabilities</th><th>Amount</th><th>Assets</th><th>Amount</th></tr></thead><tbody>
    ${liabDisplay.map((r,i)=>`<tr><td>${esc(r[0])}</td><td class="num">${r[1]?r[1].slice(3):''}</td><td>${esc(assetDisplay[i][0])}</td><td class="num">${assetDisplay[i][1]?assetDisplay[i][1].slice(3):''}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td class="num"><b>${rupee(totalLiabilities)}</b></td><td><b>Total</b></td><td class="num"><b>${rupee(totalAssets)}</b></td></tr>
  </tbody></table></div>`;
  html += diff===0 ? `<div class="msg ok" style="margin-top:10px">Balance Sheet is balanced (Total Liabilities = Total Assets).</div>` :
    `<div class="msg err" style="margin-top:10px">Balance Sheet difference of ${rupee(Math.abs(diff))} detected — see Data Quality Check.</div>`;
  return html;
}
// -- Register 15: Loan/CIF Register — every loan-type facility together in one place: loans the
// SHG has given its own members (Member Loans), and CIF the SHG itself has received from the
// VO/CLF/NRLM (which Register 4, the Internal Loan Register, deliberately does not cover, being
// about lending BY the SHG, not borrowing BY it) — many SHGs are asked to maintain exactly this
// combined view since both are "loan" money with a sanction, a rate and a repayment schedule. --
function registerLoanCIFRows(from,to){
  const loanRows = DB.loans.filter(l=>l.disbursementDate>=from && l.disbursementDate<=to).map(l=>({
    date:l.disbursementDate,
    row:['Member Loan', l.id, fmtDate(l.disbursementDate), esc(memberName(l.memberId)), rightCell(rupee(l.principal)), l.interestRate+'%', rightCell(rupee(loanOutstanding(l.id).principal)), badge(l.status, l.status==='Closed'?'grey':'green')]
  }));
  const cifRows = DB.cif.filter(c=>c.date>=from && c.date<=to).map(c=>({
    date:c.date,
    row:['CIF (Received)', c.id, fmtDate(c.date), esc(c.source||'—'), rightCell(rupee(c.amount)), c.rate+'%', rightCell(rupee(cifTrancheOutstanding(c.id))), badge(c.status, c.status==='Closed'?'grey':'green')]
  }));
  return loanRows.concat(cifRows).sort((a,b)=>a.date<b.date?-1:1).map(x=>x.row);
}
// Strips a register table cell down to plain text for sharing (WhatsApp/email/clipboard) — undoes
// the rightCell() §R§ marker, drops HTML tags (badge spans, <b>, etc.), turns a <br> into "; " so a
// multi-line Minutes Book cell doesn't collapse into one run-on word, and decodes the handful of
// entities esc() can produce. Generic on purpose: every register's rows pass through it the same
// way, so a new register type gets working Share support for free without its own text-builder.
function stripHtmlForShare(s){
  if(s==null) return '';
  let str = String(s);
  if(str.startsWith('§R§')) str = str.slice(3);
  str = str.replace(/<br\s*\/?>/gi, '; ').replace(/<[^>]+>/g,'');
  str = str.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
  return str.trim();
}
function registerRowsToPlainText(headers, rows){
  const lines = [headers.join(' | ')];
  rows.forEach(r=> lines.push(r.map(stripHtmlForShare).join(' | ')));
  return lines.join('\n');
}
// Shares the CURRENTLY DISPLAYED register (whatever viewRegisters() most recently built) via the
// device's native share sheet / clipboard, same mechanism as every other Share button in the app.
function shareRegister(){
  shareText(window.__registerShareTitle||'Register', window.__registerShareText||'Open a register first.');
}
// Opens the same register content shown on screen in a clean, chrome-free modal for a focused
// on-screen preview before printing — exactly what Print will produce (the print CSS already
// prints ONLY an open modal's content, hiding the sidebar/topbar, the same convention this app
// uses for the Appropriation Statement, Loan/CIF Schedule, MCP and Statement Extract). Printing or
// Sharing from inside this preview works exactly the same as from the main screen's own buttons.
function viewRegisterModal(){
  openModal(`<button class="close" onclick="closeModal()">×</button>${window.__registerBodyHtml||'<div class="empty">Open a register first.</div>'}
    <div class="row no-print" style="margin-top:10px">
      <button class="btn" onclick="window.print()">🖨 Print</button>
      <button class="btn secondary" onclick="shareRegister()">📤 Share</button>
    </div>`);
}
function viewRegisters(){
  const {w, from, to, label} = registersPeriodRange();
  const asOn = REGISTERS_AS_ON.includes(w.register);
  const periodLabel = asOn ? ('As on '+fmtDate(to)) : label;
  let html = `<div class="section-title no-print"><h2>Registers (Printable)</h2></div>`;
  html += `<div class="card no-print">
    <div class="row">
      <div class="field"><label>Register</label><select onchange="updateRegField('register', this.value)">
        ${registerSelectOptionsHTML(w)}
      </select></div>
      ${asOn ? '' : `<div class="field"><label>Period</label><select onchange="updateRegField('period', this.value)">
        <option value="month" ${w.period==='month'?'selected':''}>Month-wise</option>
        <option value="year" ${w.period==='year'?'selected':''}>Year-wise</option>
        <option value="custom" ${w.period==='custom'?'selected':''}>Specific Period</option>
      </select></div>
      ${w.period==='month'?`<div class="field"><label>Month</label><input type="month" value="${w.month}" onchange="updateRegField('month', this.value)"></div>`:''}
      ${w.period==='year'?`<div class="field"><label>Year</label><input type="number" min="2000" max="2100" value="${w.year}" onchange="updateRegField('year', this.value)"></div>`:''}
      ${w.period==='custom'?`<div class="field"><label>From</label><input type="date" value="${w.from}" onchange="updateRegField('from', this.value)"></div>
        <div class="field"><label>To</label><input type="date" value="${w.to}" onchange="updateRegField('to', this.value)"></div>`:''}`}
      ${(w.register==='passbook'||w.register==='memberledger')?`<div class="field"><label>Member</label><select onchange="updateRegField('passMember', this.value)">${DB.members.map(m=>`<option value="${m.id}" ${w.passMember===m.id?'selected':''}>${esc(m.name)}${m.status==='Deleted'?' (Deleted — kept for reference)':''}</option>`).join('')}</select></div>`:''}
    </div>
    <div class="row" style="margin-top:8px">
      <button class="btn secondary" onclick="viewRegisterModal()">👁 View / Print Preview</button>
      <button class="btn secondary" onclick="shareRegister()">📤 Share</button>
      <button class="btn" onclick="window.print()">🖨 Print this Register</button>
    </div>
    <p class="hint" style="margin-top:6px">"View / Print Preview" shows exactly what will print, without the menu/sidebar — use it to check the layout first. "Share" sends the same data as text via WhatsApp, email or any app on this device. Print uses the browser's own Print dialog (Ctrl/Cmd+P also works) — choose "Save as PDF" there for a soft copy, or print directly for a hard copy for record.</p>
  </div>`;

  const regLabel = (REGISTER_LIST.find(r=>r.id===w.register)||{}).label || 'Register';
  // shareHeaders/shareRows/shareBefore/shareAfter are filled in by whichever branch below runs, and
  // turned into the plain-text share payload right after the if/else chain — one shared mechanism
  // for every register rather than each branch building its own text (and risking drifting out of
  // sync with what's actually shown on screen).
  let shareHeaders = null, shareRows = null, shareBefore = [], shareAfter = [];
  let bodyHtml = `<div class="printhead"><h2>${esc(DB.profile.name||'SHG')}</h2><p>${esc(regLabel)} — ${esc(periodLabel)}</p></div>`;

  bodyHtml += `<div class="card"><h3 class="no-print">${esc(regLabel)} — ${esc(periodLabel)}</h3>`;
  if(w.register==='members'){
    const rows = registerMembersRows();
    shareHeaders = ['Member ID','Name',"Relation / Father's-Husband's Name",'Gender','Mobile','Village','Date of Joining','Status']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No members yet.</div>`;
  } else if(w.register==='minutes'){
    const rows = registerMinutesRows(from,to);
    shareHeaders = ['Date','Place','Present/Total','Proceedings & Decisions']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No meetings in this period.</div>`;
  } else if(w.register==='meeting'){
    const rows = registerMeetingRows(from,to);
    shareHeaders = ['Date','Place','Present/Total','Attendance %','Savings+Repayment Collected','Expenses','Minutes']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No meetings in this period.</div>`;
  } else if(w.register==='attendance'){
    const rows = registerAttendanceRows(from,to);
    shareHeaders = ['Date','Present/Total','Present Members','Absent Members']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No meetings in this period.</div>`;
  } else if(w.register==='savings'){
    const rows = registerSavingsRows(from,to);
    shareHeaders = ['Date','Voucher','Member','Amount','Narration']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No savings deposits in this period.</div>`;
  } else if(w.register==='loan'){
    const rows = registerLoanRows(from,to);
    shareHeaders = ['Loan ID','Disbursed On','Member','Purpose','Principal','Rate','Outstanding','Status']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No loans disbursed in this period.</div>`;
  } else if(w.register==='repayment'){
    const rows = registerRepaymentRows(from,to);
    shareHeaders = ['Date','Voucher','Member','Loan ID','Principal Repaid','Interest Repaid','Narration']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No repayments in this period.</div>`;
  } else if(w.register==='interest'){
    const rows = registerInterestRows(from,to);
    shareHeaders = ['Date','Voucher','Nature','Member','Amount','Narration']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No interest entries in this period.</div>`;
  } else if(w.register==='cashbook' || w.register==='bankbook' || w.register==='assets'){
    const code = w.register==='cashbook'?'CASH':(w.register==='bankbook'?'BANK':'OTHER_ASSETS');
    const {opening, closing, rows} = registerBookRows(code, from, to);
    shareHeaders = ['Date','Voucher','Particulars', w.register==='assets'?'Addition (Dr)':'Receipts (Dr)', w.register==='assets'?'Deduction (Cr)':'Payments (Cr)','Balance']; shareRows = rows;
    shareBefore = ['Opening Balance: '+rupee(opening)]; shareAfter = ['Closing Balance: '+rupee(closing)];
    bodyHtml += `<div class="grid cols2 no-print">${stat('Opening Balance', rupee(opening))}${stat('Closing Balance', rupee(closing))}</div>`;
    bodyHtml += `<p><b>Opening Balance: ${rupee(opening)}</b></p>`;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No entries in this period.</div>`;
    bodyHtml += `<p><b>Closing Balance: ${rupee(closing)}</b></p>`;
    if(w.register==='assets') bodyHtml += `<p class="hint" style="margin-top:6px">Built from every posting against the "Other Assets" ledger head — an asset purchase debits it, a disposal/write-off credits it. For a register that also tracks each individual item (make, quantity, location), note those details in the transaction narration when posting the purchase/disposal.</p>`;
  } else if(w.register==='ledger'){
    const rows = registerLedgerRows(from,to);
    shareHeaders = ['Account','Opening','Debit (Period)','Credit (Period)','Closing'];
    shareRows = rows.map(r=>[r.label, rupee(r.opening), rupee(r.dr), rupee(r.cr), rupee(r.closing)]);
    bodyHtml += rows.length ? tbl(shareHeaders, rows.map(r=>[esc(r.label), rightCell(rupee(r.opening)), rightCell(rupee(r.dr)), rightCell(rupee(r.cr)), rightCell(rupee(r.closing))]))
      : `<div class="empty">No ledger movement in this period.</div>`;
  } else if(w.register==='passbook' || w.register==='memberledger'){
    const m = DB.members.find(x=>x.id===w.passMember);
    if(!m){ bodyHtml += `<div class="empty">No members yet.</div>`; }
    else {
      shareBefore.push(m.name+' ('+m.id+')');
      bodyHtml += `<p><b>${esc(m.name)} (${m.id})</b></p>`;
      if(w.register==='memberledger'){
        shareBefore.push('Savings Balance: '+rupee(memberSavingsBalance(m.id)), 'Loan Outstanding (All Loans): '+rupee(memberLoanOutstanding(m.id)));
        bodyHtml += `<div class="grid cols2 no-print">${stat('Savings Balance', rupee(memberSavingsBalance(m.id)))}${stat('Loan Outstanding (All Loans)', rupee(memberLoanOutstanding(m.id)))}</div>`;
      }
      const txns = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.memberId===m.id && t.date>=from && t.date<=to).sort((a,b)=>a.date<b.date?-1:1);
      shareHeaders = ['Date','Voucher','Type','Loan ID','Debit','Credit','Amount','Narration'];
      shareRows = txns.map(t=>[fmtDate(t.date),t.voucherNo,t.type,t.loanId||'—',accountLabel(t.debit),accountLabel(t.credit),rupee(t.amount),t.narration]);
      bodyHtml += txns.length ? tbl(shareHeaders, txns.map(t=>[fmtDate(t.date),t.voucherNo,t.type,t.loanId||'—',accountLabel(t.debit),accountLabel(t.credit),rightCell(rupee(t.amount)),esc(t.narration)]))
        : `<div class="empty">No entries for this member in this period.</div>`;
    }
  } else if(w.register==='receiptspayments'){
    const rows = registerReceiptsPaymentsRows(from,to);
    const totals = registerReceiptsPaymentsTotals(from,to);
    shareHeaders = ['Date','Voucher','Particulars','Receipts','Payments']; shareRows = rows;
    shareAfter = ['Total Receipts: '+rupee(totals.receipts), 'Total Payments: '+rupee(totals.payments)];
    bodyHtml += `<div class="grid cols2 no-print">${stat('Total Receipts', rupee(totals.receipts))}${stat('Total Payments', rupee(totals.payments))}</div>`;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No receipts or payments in this period.</div>`;
    bodyHtml += `<p style="margin-top:8px"><b>Total Receipts: ${rupee(totals.receipts)} &nbsp; | &nbsp; Total Payments: ${rupee(totals.payments)}</b></p>`;
    bodyHtml += `<p class="hint" style="margin-top:6px">A transfer between the SHG's own Cash, Bank and UPI accounts (e.g. cash deposited into the bank) is excluded here — it is neither a receipt from, nor a payment to, an outside party.</p>`;
  } else if(w.register==='incomeexpenditure'){
    const ie = incomeExpenditureLines(from,to);
    shareBefore = ie.incomeLines.map(x=>'By '+x.label+': '+rupee(x.amt))
      .concat(ie.expenseLines.map(x=>'To '+x.label+': '+rupee(x.amt)))
      .concat([(ie.surplus>=0?'Excess of Income over Expenditure':'Excess of Expenditure over Income')+': '+rupee(Math.abs(ie.surplus))]);
    bodyHtml += `<p class="hint no-print">Shown in the classic Indian "T" (Dr/Cr) format commonly used for Not-for-Profit Organisations and Societies, as recommended in ICAI's guidance for NPO accounting.</p>`;
    bodyHtml += incomeExpenditureTableHTML(from,to);
  } else if(w.register==='trialbalance'){
    const tb = generateTrialBalance();
    shareHeaders = ['Account Head','Debit','Credit'];
    shareRows = tb.rows.map(r=>[r.label, r.dr?rupee(r.dr):'', r.cr?rupee(r.cr):'']).concat([['TOTAL', rupee(tb.totalDr), rupee(tb.totalCr)]]);
    shareAfter = [tb.diff===0 ? 'Trial Balance is matched. Total Debit = Total Credit.' : ('Trial Balance does NOT match. Difference: '+rupee(Math.abs(tb.diff)))];
    const rows = tb.rows.map(r=>[r.label, rightCell(r.dr?rupee(r.dr):''), rightCell(r.cr?rupee(r.cr):'')]);
    bodyHtml += tbl(shareHeaders, rows.concat([['<b>TOTAL</b>', rightCell('<b>'+rupee(tb.totalDr)+'</b>'), rightCell('<b>'+rupee(tb.totalCr)+'</b>')]]));
    bodyHtml += tb.diff===0 ? `<div class="msg ok" style="margin-top:10px">Trial Balance is matched. Total Debit = Total Credit.</div>` :
      `<div class="msg err" style="margin-top:10px">Trial Balance does NOT match. Difference: ${rupee(Math.abs(tb.diff))}.</div>`;
  } else if(w.register==='balancesheet'){
    const bs = balanceSheetData(to);
    shareBefore = ['Liabilities:'].concat(bs.liabRows.map(r=>'  '+r[0]+': '+rupee(r[1]))).concat(['  Total: '+rupee(bs.totalLiabilities)])
      .concat(['Assets:']).concat(bs.assetRows.map(r=>'  '+r[0]+': '+rupee(r[1]))).concat(['  Total: '+rupee(bs.totalAssets)]);
    bodyHtml += `<p class="hint no-print">Shown in the classic Indian "T" (Liabilities/Assets) format commonly used for Not-for-Profit Organisations and Societies, as recommended in ICAI's guidance for NPO accounting.</p>`;
    bodyHtml += balanceSheetTableHTML(to);
  } else if(w.register==='loancif'){
    const rows = registerLoanCIFRows(from,to);
    shareHeaders = ['Type','ID','Date','Member / Source','Principal / Amount','Rate','Outstanding','Status']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No loans disbursed or CIF received in this period.</div>`;
  } else if(w.register==='actionpoints'){
    const rows = registerActionPointsRows();
    const openCount = (DB.actionPoints||[]).filter(a=>a.status!=='Completed').length;
    shareHeaders = ['Meeting Date','Action / Topic','Decision','Responsible','Target Date','Status']; shareRows = rows;
    shareAfter = ['Still Open: '+openCount+' of '+rows.length];
    bodyHtml += `<div class="grid cols2 no-print">${stat('Open Action Points', openCount)}${stat('Total Recorded', rows.length)}</div>`;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No action points recorded yet — these are created automatically from a meeting's Minutes whenever a Decision Taken, Responsible Person or Target Date is filled in.</div>`;
  }
  bodyHtml += `</div>`;

  // Build the plain-text Share payload from whatever the branch above populated, so Share always
  // matches what's on screen (and in the Print/View Preview) exactly, for any register.
  let shareLines = [(DB.profile.name||'SHG')+' — '+regLabel, periodLabel, ''];
  if(shareBefore.length) shareLines = shareLines.concat(shareBefore, ['']);
  if(shareHeaders && shareRows) shareLines.push(shareRows.length ? registerRowsToPlainText(shareHeaders, shareRows) : '(No entries for this selection.)');
  if(shareAfter.length) shareLines = shareLines.concat([''], shareAfter);
  window.__registerShareText = shareLines.join('\n');
  window.__registerShareTitle = (DB.profile.name||'SHG')+' — '+regLabel;
  window.__registerBodyHtml = bodyHtml;

  html += bodyHtml;
  return html;
}

/* ============================================================ MEMBER STATEMENT */
function viewMemberStatement(){
  let html = `<div class="section-title"><h2>Member Statement</h2></div>`;
  html += `<div class="card"><label>Select Member</label><select id="msMember" onchange="render()" style="max-width:340px">${DB.members.map(m=>`<option value="${m.id}">${esc(m.name)}${m.status==='Deleted'?' (Deleted — kept for reference)':''}</option>`).join('')}</select></div>`;
  if(!DB.members.length){ html += `<div class="card"><div class="empty">No members yet.</div></div>`; return html; }
  const sel = document.getElementById && document.getElementById('msMember') ? document.getElementById('msMember').value : DB.members[0].id;
  const m = DB.members.find(x=>x.id===sel) || DB.members[0];
  const memberLoans = DB.loans.filter(l=>l.memberId===m.id);
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>${esc(m.name)}</h3></div>
    <div class="grid cols4">
    ${stat('Savings Balance', rupee(memberSavingsBalance(m.id)))}
    ${stat('Loan Outstanding (All Loans)', rupee(memberLoanOutstanding(m.id)))}
    ${stat('Date of Joining', fmtDate(m.doj))}
    ${stat('Status', m.status)}
  </div></div>`;
  if(memberLoans.length){
    html += `<div class="card"><h3>Loans</h3>${tbl(['Loan ID','Purpose','Principal','O/S','Status'],
      memberLoans.map(l=>[l.id, esc(l.purpose||'—'), rightCell(rupee(l.principal)), rightCell(rupee(loanOutstanding(l.id).principal)),
        badge(l.status, l.status==='Closed'?'grey':'green')]))}</div>`;
  }
  const loanFilter = window.__msLoanFilter || 'all';
  let allTxns = DB.transactions.filter(t=>t.memberId===m.id).sort((a,b)=>a.date<b.date?-1:1);
  // Two separate passbook-style statements, per the member's own request: one for Savings
  // (deposits/withdrawals into Member Savings), one for Loans (disbursement/principal/interest
  // against Member Loans) — rather than one combined mixed list.
  let savingsTxns = allTxns.filter(t=>t.debit==='MEMBER_SAVINGS'||t.credit==='MEMBER_SAVINGS');
  let loanTxns = allTxns.filter(t=>t.loanId || t.debit==='MEMBER_LOANS' || t.credit==='MEMBER_LOANS');
  const otherTxns = allTxns.filter(t=>!savingsTxns.includes(t) && !loanTxns.includes(t));
  if(memberLoans.length>1){
    html += `<div class="card"><label>Filter Loan Statement by Loan</label><select id="msLoanFilter" onchange="window.__msLoanFilter=this.value; render();" style="max-width:280px">
      <option value="all" ${loanFilter==='all'?'selected':''}>All Loans</option>
      ${memberLoans.map(l=>`<option value="${l.id}" ${loanFilter===l.id?'selected':''}>${l.id} — ${esc(l.purpose||'')}</option>`).join('')}
    </select></div>`;
  }
  if(memberLoans.length>1 && loanFilter!=='all') loanTxns = loanTxns.filter(t=>t.loanId===loanFilter);
  let savRunning = 0;
  const savRows = savingsTxns.map(t=>{
    const isCr = t.credit==='MEMBER_SAVINGS';
    savRunning = Math.round((savRunning+(isCr?t.amount:-t.amount))*100)/100;
    return [fmtDate(t.date), t.voucherNo, t.type, isCr?rightCell(rupee(t.amount)):'—', !isCr?rightCell(rupee(t.amount)):'—', rightCell(rupee(savRunning)), esc(t.narration)];
  });
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>Savings Statement — ${esc(m.name)}</h3><button class="btn secondary small" onclick="shareMemberSavingsStatement('${m.id}')">Share</button></div>
    ${savRows.length?tbl(['Date','Voucher','Type','Deposit','Withdrawal','Balance','Narration'], savRows):`<div class="empty">No savings transactions for this member.</div>`}</div>`;
  let loanRunning = 0;
  const loanRows = loanTxns.map(t=>{
    let delta = 0;
    if(t.debit==='MEMBER_LOANS') delta = t.amount; // disbursement — increases outstanding
    else if(t.credit==='MEMBER_LOANS') delta = -t.amount; // principal repayment — decreases outstanding
    loanRunning = Math.round((loanRunning+delta)*100)/100;
    return [fmtDate(t.date), t.voucherNo, t.type, t.loanId||'—', t.debit==='MEMBER_LOANS'?rightCell(rupee(t.amount)):'—',
      t.credit==='MEMBER_LOANS'?rightCell(rupee(t.amount)):'—', t.credit==='INTEREST_INCOME'?rightCell(rupee(t.amount)):'—',
      rightCell(rupee(loanRunning)), esc(t.narration)];
  });
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>Loan Statement — ${esc(m.name)}</h3><button class="btn secondary small" onclick="shareMemberLoanStatement('${m.id}')">Share</button></div>
    ${loanRows.length?tbl(['Date','Voucher','Type','Loan ID','Disbursed','Principal Paid','Interest Paid','Outstanding','Narration'], loanRows):`<div class="empty">No loan transactions for this member.</div>`}</div>`;
  if(otherTxns.length){
    html += `<div class="card"><h3>Other (Fine/Penalty, etc.) — ${esc(m.name)}</h3>${tbl(['Date','Voucher','Type','Debit','Credit','Amount','Narration'],
      otherTxns.map(t=>[fmtDate(t.date),t.voucherNo,t.type,accountLabel(t.debit),accountLabel(t.credit),rightCell(rupee(t.amount)),esc(t.narration)]))}</div>`;
  }
  window.__memberSavingsStatementShareText = memberSavingsStatementText(m.id);
  window.__memberLoanStatementShareText = memberLoanStatementText(m.id);
  return html;
}
function shareMemberSavingsStatement(){ shareText((DB.profile.name||'SHG')+' — Savings Statement', window.__memberSavingsStatementShareText||'Not generated yet.'); }
function shareMemberLoanStatement(){ shareText((DB.profile.name||'SHG')+' — Loan Statement', window.__memberLoanStatementShareText||'Not generated yet.'); }
// Standalone (DOM-free) statement-text builders — used both by the single-member Member
// Statement screen above and by the bulk Monthly Statements screen below, so the exact same
// text a member sees on screen is what actually gets shared, in either place.
function memberStatementTxnGroups(memberId){
  const allTxns = DB.transactions.filter(t=>t.memberId===memberId && !t.reversed && !t.reversalOf).sort((a,b)=>a.date<b.date?-1:1);
  const savingsTxns = allTxns.filter(t=>t.debit==='MEMBER_SAVINGS'||t.credit==='MEMBER_SAVINGS');
  const loanTxns = allTxns.filter(t=>t.loanId || t.debit==='MEMBER_LOANS' || t.credit==='MEMBER_LOANS');
  return {allTxns, savingsTxns, loanTxns};
}
function memberSavingsStatementText(memberId){
  const m = DB.members.find(x=>x.id===memberId); if(!m) return '';
  const {savingsTxns} = memberStatementTxnGroups(memberId);
  const lines = [(DB.profile.name||'SHG')+' — Savings Statement', m.name+' ('+m.id+')', 'As on '+fmtDate(todayStr()), '',
    'Savings Balance: '+rupee(memberSavingsBalance(memberId)), '', 'Transactions:'];
  savingsTxns.slice(-20).forEach(t=>lines.push('  '+fmtDate(t.date)+' — '+t.type+' — '+rupee(t.amount)));
  return lines.join('\n');
}
function memberLoanStatementText(memberId){
  const m = DB.members.find(x=>x.id===memberId); if(!m) return '';
  const memberLoans = DB.loans.filter(l=>l.memberId===memberId);
  const {loanTxns} = memberStatementTxnGroups(memberId);
  const lines = [(DB.profile.name||'SHG')+' — Loan Statement', m.name+' ('+m.id+')', 'As on '+fmtDate(todayStr()), '',
    'Loan Outstanding (All Loans): '+rupee(memberLoanOutstanding(memberId)), ''];
  if(memberLoans.length){ lines.push('Loans:'); memberLoans.forEach(l=>lines.push('  '+l.id+' — '+(l.purpose||'')+' — Principal '+rupee(l.principal)+' — O/S '+rupee(loanOutstanding(l.id).principal)+' — '+l.status)); lines.push(''); }
  lines.push('Transactions:');
  loanTxns.slice(-20).forEach(t=>lines.push('  '+fmtDate(t.date)+' — '+t.type+(t.loanId?(' ('+t.loanId+')'):'')+' — '+rupee(t.amount)));
  return lines.join('\n');
}
// One combined message (Savings section + Loan section) — used for the Monthly Statements bulk
// send, so a member gets ONE WhatsApp message / ONE email covering both, rather than two.
function memberCombinedStatementText(memberId){
  return memberSavingsStatementText(memberId) + '\n\n— — — — —\n\n' + memberLoanStatementText(memberId);
}

/* ============================================================ STATEMENT EXTRACT (any Member OR any ledger Head, for any date range) */
// One general-purpose statement generator: pick either a Member (their own combined
// savings+loan+fine transaction history) or any ledger Head/account (Cash, Bank, a specific
// expense head, Interest Income, etc.), pick a From/To date, and get an Opening Balance
// (computed from everything posted before "from"), the transactions within the period with a
// running balance, and a Closing Balance — the same shape as a bank passbook statement.
function statementExtractUI(){
  if(!window.__stmtUI) window.__stmtUI = { kind:'member', memberId:'', head:'', from: fyStart(), to: todayStr(), fy:'' };
  return window.__stmtUI;
}
function updateStatementExtractField(field, val){ statementExtractUI()[field] = val; render(); }
// Financial-year quick-select for "year-wise statement" — lists every FY from the SHG's earliest
// posted transaction through the current FY, using the profile's own Financial Year Start (default
// 1-April), so a member/head statement for a whole year can be pulled up in one click.
function fyBoundsForStartYear(y){
  const [mm,dd] = (DB.profile.financialYearStart||'04-01').split('-').map(Number);
  const from = `${y}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`;
  const endDate = new Date(y+1, mm-1, dd); endDate.setDate(endDate.getDate()-1);
  const to = endDate.toISOString().slice(0,10);
  return { from, to };
}
function fyStartYearOf(dateStr){
  const [mm,dd] = (DB.profile.financialYearStart||'04-01').split('-').map(Number);
  const d = new Date(dateStr+'T00:00:00');
  const fyThis = new Date(d.getFullYear(), mm-1, dd);
  return d < fyThis ? d.getFullYear()-1 : d.getFullYear();
}
function financialYearsAvailable(){
  const dates = DB.transactions.map(t=>t.date).filter(Boolean);
  dates.push(todayStr());
  const years = dates.map(fyStartYearOf);
  const minY = Math.min(...years), maxY = Math.max(...years);
  const out = [];
  for(let y=maxY; y>=minY; y--){
    const {from,to} = fyBoundsForStartYear(y);
    out.push({ value:String(y), label:'FY '+y+'-'+String(y+1).slice(2), from, to });
  }
  return out;
}
function updateStatementExtractFY(val){
  const u = statementExtractUI();
  u.fy = val;
  if(val){ const found = financialYearsAvailable().find(y=>y.value===val); if(found){ u.from = found.from; u.to = found.to; } }
  render();
}
// Manual date edits clear the FY quick-select (a hand-picked range is no longer "the whole FY").
function updateStatementExtractDate(field, val){ const u = statementExtractUI(); u[field] = val; u.fy = ''; render(); }
function computeStatementExtract(){
  const u = statementExtractUI();
  const codes = allLedgerCodes();
  let subjectLabel = '', filterFn = null, normalDebit = true;
  if(u.kind==='member'){
    const memberId = u.memberId || (DB.members[0] && DB.members[0].id) || '';
    const m = DB.members.find(x=>x.id===memberId);
    subjectLabel = m ? m.name+' ('+m.id+')' : '—';
    filterFn = t=>t.memberId===memberId;
    normalDebit = false; // shown as a passbook — receipts (savings in, loan disbursed) increase what the SHG owes/lent; kept simple as Dr=debit side, Cr=credit side below, not a signed "balance" concept for a member
  } else {
    const head = u.head || codes[0];
    subjectLabel = accountLabel(head);
    filterFn = t=>t.debit===head||t.credit===head;
    normalDebit = (accountType(head)==='asset'||accountType(head)==='expense');
  }
  const allTxns = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && filterFn(t)).sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:0));
  const before = allTxns.filter(t=>t.date<u.from);
  const within = allTxns.filter(t=>t.date>=u.from && t.date<=u.to);
  let opening = 0;
  if(u.kind==='head'){
    before.forEach(t=>{ const isDr = t.debit===u.head; opening += normalDebit ? (isDr?t.amount:-t.amount) : (isDr?-t.amount:t.amount); });
  } else {
    // For a member, "opening" is simply net Dr-Cr of everything before the period, using the
    // SHG's own books convention: money the member paid IN (credit side, e.g. MEMBER_SAVINGS
    // credited, or MEMBER_LOANS credited on repayment) net of money paid OUT to them (debit side,
    // e.g. Disbursement debiting MEMBER_LOANS). This mirrors a passbook running balance.
    before.forEach(t=>{ const isCr = t.credit==='MEMBER_SAVINGS'||t.credit==='MEMBER_LOANS'; opening += isCr ? t.amount : -t.amount; });
  }
  opening = Math.round(opening*100)/100;
  let running = opening;
  const rows = within.map(t=>{
    let delta;
    if(u.kind==='head'){ const isDr = t.debit===u.head; delta = normalDebit ? (isDr?t.amount:-t.amount) : (isDr?-t.amount:t.amount); }
    else { const isCr = t.credit==='MEMBER_SAVINGS'||t.credit==='MEMBER_LOANS'; delta = isCr ? t.amount : -t.amount; }
    running = Math.round((running+delta)*100)/100;
    return { date:t.date, voucherNo:t.voucherNo, type:t.type, narration:t.narration, debit:t.debit, credit:t.credit, amount:t.amount, balance: running };
  });
  const closing = rows.length ? rows[rows.length-1].balance : opening;
  return { u, subjectLabel, opening, rows, closing };
}
function viewStatementExtract(){
  const u = statementExtractUI();
  let html = `<div class="section-title"><h2>Statement Extract</h2></div>`;
  html += `<div class="msg info">Extract a statement for any Member (their combined savings/loan/fine history) or for any ledger Head (Cash, Bank, a specific expense head, Interest Income, etc.) over any date range — with an automatically computed Opening Balance, period transactions, and Closing Balance, like a passbook.</div>`;
  const codes = allLedgerCodes();
  html += `<div class="card"><div class="row">
    <div class="field"><label>Statement For</label><select onchange="updateStatementExtractField('kind', this.value)">
      <option value="member" ${u.kind==='member'?'selected':''}>A Member</option>
      <option value="head" ${u.kind==='head'?'selected':''}>A Ledger Head / Account</option>
    </select></div>
    ${u.kind==='member' ?
      `<div class="field"><label>Member</label><select onchange="updateStatementExtractField('memberId', this.value)">${DB.members.map(m=>`<option value="${m.id}" ${(u.memberId||DB.members[0]&&DB.members[0].id)===m.id?'selected':''}>${esc(m.name)}${m.status==='Deleted'?' (Deleted)':''}</option>`).join('')}</select></div>` :
      `<div class="field"><label>Ledger Head</label><select onchange="updateStatementExtractField('head', this.value)">${codes.map(c=>`<option value="${c}" ${(u.head||codes[0])===c?'selected':''}>${accountLabel(c)}</option>`).join('')}</select></div>`}
    <div class="field"><label>Financial Year (quick-select)</label><select onchange="updateStatementExtractFY(this.value)">
      <option value="">Custom range</option>
      ${financialYearsAvailable().map(y=>`<option value="${y.value}" ${u.fy===y.value?'selected':''}>${y.label}</option>`).join('')}
    </select></div>
    <div class="field"><label>From</label><input type="date" value="${u.from}" onchange="updateStatementExtractDate('from', this.value)"></div>
    <div class="field"><label>To</label><input type="date" value="${u.to}" onchange="updateStatementExtractDate('to', this.value)"></div>
  </div></div>`;
  if(u.kind==='member' && !DB.members.length){ html += `<div class="card"><div class="empty">No members yet.</div></div>`; return html; }

  const g = computeStatementExtract();
  html += `<div class="printhead"><h2>${esc(DB.profile.name||'SHG')}</h2><p>Statement — ${esc(g.subjectLabel)} — ${fmtDate(g.u.from)} to ${fmtDate(g.u.to)}</p></div>`;
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>${esc(g.subjectLabel)}</h3><button class="btn secondary small" onclick="shareStatementExtract()">Share</button> <button class="btn secondary small" onclick="window.print()">🖨 Print</button></div>
    <div class="grid cols3">${stat('Opening Balance', rupee(g.opening))}${stat('Transactions in Period', g.rows.length)}${stat('Closing Balance', '<b>'+rupee(g.closing)+'</b>')}</div>
  </div>`;
  html += `<div class="card"><h3>Transactions — ${fmtDate(g.u.from)} to ${fmtDate(g.u.to)}</h3>${g.rows.length ? tbl(['Date','Voucher','Type','Debit A/c','Credit A/c','Amount','Running Balance'],
    g.rows.map(r=>[fmtDate(r.date), r.voucherNo, r.type, accountLabel(r.debit), accountLabel(r.credit), rightCell(rupee(r.amount)), rightCell(rupee(r.balance))])) : `<div class="empty">No transactions in this period.</div>`}</div>`;

  const lines = [(DB.profile.name||'SHG')+' — Statement', g.subjectLabel, fmtDate(g.u.from)+' to '+fmtDate(g.u.to), '',
    'Opening Balance: '+rupee(g.opening), 'Closing Balance: '+rupee(g.closing), '', 'Transactions:'];
  g.rows.forEach(r=>lines.push('  '+fmtDate(r.date)+' — '+r.type+' — '+rupee(r.amount)+' — Bal '+rupee(r.balance)));
  window.__statementExtractShareText = lines.join('\n');
  return html;
}
function shareStatementExtract(){ shareText((DB.profile.name||'SHG')+' — Statement', window.__statementExtractShareText||'Not generated yet.'); }

/* ============================================================ BACKUP & RESTORE */
// Most browsers give localStorage a ~5MB-per-origin quota (this is a practical, widely-used
// figure — there is no standard JS API to read the actual quota), which is what this app relies
// on entirely for its data (offline-first, no backend). This estimates how much of that budget
// this app's own saved data is currently using, so a group approaching the limit gets a warning
// well before a save could ever silently fail.
const LS_QUOTA_ESTIMATE_BYTES = 5*1024*1024;
function storageUsageInfo(){
  let usedBytes = 0;
  try{
    const raw = localStorage.getItem(LS_KEY);
    usedBytes = raw ? (raw.length*2) : 0; // JS strings are UTF-16 internally — 2 bytes/char is the standard estimate used for localStorage quota
  }catch(e){ usedBytes = 0; }
  const totalBytes = LS_QUOTA_ESTIMATE_BYTES;
  const remainingBytes = Math.max(0, totalBytes-usedBytes);
  const usedPct = Math.min(100, Math.round((usedBytes/totalBytes)*1000)/10);
  return { usedBytes, totalBytes, remainingBytes, usedPct };
}
function formatBytes(n){
  if(n<1024) return n+' B';
  if(n<1024*1024) return (n/1024).toFixed(1)+' KB';
  return (n/(1024*1024)).toFixed(2)+' MB';
}
/* ============================================================ BULK DATA IMPORT (CSV/Excel)
   Lets an SHG bring its existing paper/Excel records into the app in bulk instead of typing
   every member and historical entry in one at a time — the "posting of existing data by
   uploading" requirement. Two templates are provided, each downloadable as a .csv file that
   opens directly in Excel (or Google Sheets) for editing and re-saving as CSV:
     1. Members — bulk-creates member records (same fields as Add Member).
     2. Transactions/Journal — bulk-posts historical ledger entries through the SAME postTxn()
        used everywhere else in the app, so double-entry integrity, Trial Balance and Data
        Quality checks all apply exactly as they would to entries made one at a time. This is
        deliberately NOT a separate/parallel data-loading path — it is the ordinary posting
        engine, just looped over many rows.
   Every import previews parsed rows with per-row validation BEFORE anything is committed, so
   a bad file can be fixed and re-uploaded without partial, hard-to-undo damage. */
function bulkImportUI(){
  if(!window.__bulkImportUI) window.__bulkImportUI = { members:null, txns:null };
  return window.__bulkImportUI;
}
// Minimal CSV parser: handles quoted fields (with embedded commas, newlines and "" escapes),
// which a plain String.split(',') cannot. Returns an array of rows, each an array of cell strings.
function parseCSV(text){
  const rows = []; let row = []; let field = ''; let inQuotes = false;
  const s = String(text||'').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
  for(let i=0;i<s.length;i++){
    const c = s[i];
    if(inQuotes){
      if(c==='"'){ if(s[i+1]==='"'){ field+='"'; i++; } else { inQuotes=false; } }
      else field += c;
    } else {
      if(c==='"') inQuotes = true;
      else if(c===','){ row.push(field); field=''; }
      else if(c==='\n'){ row.push(field); rows.push(row); row=[]; field=''; }
      else field += c;
    }
  }
  if(field.length || row.length){ row.push(field); rows.push(row); }
  return rows.filter(r => !(r.length===1 && r[0].trim()===''));
}
function csvRowsToObjects(rows){
  if(!rows.length) return [];
  const headers = rows[0].map(h=>h.trim());
  return rows.slice(1).map(r => { const o={}; headers.forEach((h,i)=> o[h] = (r[i]!==undefined?r[i]:'').trim()); return o; });
}
function downloadMembersImportTemplate(){
  downloadFile('members_import_template.csv', toCSV(
    ['Name','Gender','Relation','FatherHusband','Mobile','Email','Village','DOJ','Status','Occupation','Nominee','BankAccno','BankIfsc'],
    [['Sunita Devi','Female','W/o','Ram Lal','9876543210','sunita.devi@example.com','Rampur','2025-04-01','Active','Agriculture','Geeta Devi','','']]
  ));
}
function downloadTransactionsImportTemplate(){
  downloadFile('transactions_import_template.csv', toCSV(
    ['Date','Type','DebitAccount','CreditAccount','Amount','MemberName','Narration'],
    [['2025-04-05','Journal','CASH','MEMBER_SAVINGS','100','Sunita Devi','Opening savings balance brought forward']]
  ));
}
function bulkImportMembersFile(){
  const inp = document.getElementById('bulkImportMembersFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI();
    const seenInFile = [];
    u.members = objs.map(o=>{
      const errors = [];
      if(!o.Name) errors.push('Name is required');
      const gender = ['Male','Female'].includes(o.Gender) ? o.Gender : 'Female';
      const relation = ['W/o','D/o','S/o'].includes(o.Relation) ? o.Relation : 'W/o';
      const status = ['Active','Inactive','Exited'].includes(o.Status) ? o.Status : 'Active';
      const doj = /^\d{4}-\d{2}-\d{2}$/.test(o.DOJ) ? o.DOJ : todayStr();
      const nameKey = String(o.Name||'').trim().toLowerCase(); const fhKey = String(o.FatherHusband||'').trim().toLowerCase();
      const dupExisting = DB.members.some(x=>x.name.trim().toLowerCase()===nameKey && x.fatherHusband.trim().toLowerCase()===fhKey);
      const dupInFile = seenInFile.some(k=>k[0]===nameKey && k[1]===fhKey);
      if(dupExisting || dupInFile) errors.push('Possible duplicate '+(dupInFile?'within this file':'of an existing member')+' (same name & relation name)');
      seenInFile.push([nameKey, fhKey]);
      return { name:o.Name||'', gender, relation, fatherHusband:o.FatherHusband||'', mobile:o.Mobile||'', email:o.Email||'', village:o.Village||'',
        doj, status, occupation:o.Occupation||'', nominee:o.Nominee||'', bankAccno:o.BankAccno||'', bankIfsc:o.BankIfsc||'', errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportMembers(){
  const u = bulkImportUI();
  if(!u.members || !u.members.length){ return; }
  let added=0, skippedError=0, skippedCap=0;
  u.members.forEach(m=>{
    if(m.errors.length){ skippedError++; return; }
    if(activeMembers().length>=SHG_MAX_MEMBERS && (m.status==='Active')){ skippedCap++; return; }
    const {errors, ...rec} = m;
    const newId = nextId('MEM');
    DB.members.push(Object.assign({id:newId}, rec));
    added++;
  });
  logAudit('BULK_IMPORT_MEMBERS', added+' member(s) imported from CSV; '+skippedError+' skipped (validation errors); '+skippedCap+' skipped (would exceed the '+SHG_MAX_MEMBERS+'-member cap)');
  let msg = added+' member(s) imported.';
  if(skippedError) msg += ' '+skippedError+' row(s) skipped due to errors.';
  if(skippedCap) msg += ' '+skippedCap+' row(s) skipped — would exceed the maximum of '+SHG_MAX_MEMBERS+' active members.';
  flash((skippedError||skippedCap)?'error':'ok', msg);
  u.members = null;
  render();
}
function bulkImportTransactionsFile(){
  const inp = document.getElementById('bulkImportTxnFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI();
    u.txns = objs.map(o=>{
      const errors = [];
      if(!/^\d{4}-\d{2}-\d{2}$/.test(o.Date||'')) errors.push('Date must be YYYY-MM-DD');
      const debit = (o.DebitAccount||'').trim(); const credit = (o.CreditAccount||'').trim();
      if(!ACCOUNTS[debit] && !debit.startsWith('EXP_')) errors.push('Unknown Debit Account: '+debit);
      if(!ACCOUNTS[credit] && !credit.startsWith('EXP_')) errors.push('Unknown Credit Account: '+credit);
      if(debit && credit && debit===credit) errors.push('Debit and Credit Account must differ');
      const amount = parseFloat(o.Amount);
      if(!amount || amount<=0) errors.push('Amount must be a positive number');
      let memberId = '';
      if(o.MemberName){
        const mm = DB.members.find(x=>x.name.trim().toLowerCase()===o.MemberName.trim().toLowerCase());
        if(mm) memberId = mm.id; else errors.push('Member "'+o.MemberName+'" not found — leave MemberName blank if this entry is not member-specific');
      }
      return { date:o.Date||'', type:o.Type||'Journal', debit, credit, amount, memberId, memberName:o.MemberName||'', narration:o.Narration||'', errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportTransactions(){
  const u = bulkImportUI();
  if(!u.txns || !u.txns.length){ return; }
  let posted=0, skipped=0; const failReasons=[];
  u.txns.forEach(t=>{
    if(t.errors.length){ skipped++; return; }
    try{
      postTxn({date:t.date, type:t.type, debit:t.debit, credit:t.credit, amount:t.amount, memberId:t.memberId, narration:t.narration||'Bulk import'});
      posted++;
    }catch(e){ skipped++; failReasons.push(t.date+' '+t.debit+'/'+t.credit+': '+e.message); }
  });
  const tb = generateTrialBalance();
  logAudit('BULK_IMPORT_TRANSACTIONS', posted+' transaction(s) imported from CSV; '+skipped+' skipped'+(failReasons.length?(' ('+failReasons.join('; ')+')'):''));
  let msg = posted+' transaction(s) posted.'+(skipped?(' '+skipped+' row(s) skipped due to errors.'):'');
  if(tb.diff!==0) msg += ' Note: Trial Balance now shows a difference of '+rupee(Math.abs(tb.diff))+' — check Data Quality.';
  flash((skipped||tb.diff!==0)?'error':'ok', msg);
  u.txns = null;
  render();
}
/* ---- Migration of an ALREADY-RUNNING SHG: opening savings per member + existing (part-repaid) loans ----
   Most SHGs adopting this app have been running for years, so they need to bring in "where we stand
   today" rather than every historical meeting. Both imports below post through the ordinary
   postTxn() engine against SHG Fund/Capital (the same account Opening Cash/Bank is posted against),
   so Debit = Credit holds, the Trial Balance stays balanced and SHG Fund ends up equal to the
   group's true opening net worth (cash + bank + loans out − member savings − borrowings). They use
   their own transaction types ("Opening Savings", "Opening Loan") so they never get mistaken for a
   meeting's savings collection/disbursement and are never touched by the Opening Cash/Bank
   re-posting logic. Enter Opening Cash/Bank first in Settings. */
function downloadOpeningSavingsImportTemplate(){
  downloadFile('opening_savings_import_template.csv', toCSV(
    ['MemberName','SavingsBalance','AsOnDate'],
    [['Sunita Devi','4500','2026-09-30']]
  ));
}
function downloadExistingLoansImportTemplate(){
  downloadFile('existing_loans_import_template.csv', toCSV(
    ['LoanRef','MemberName','Purpose','DisbursementDate','Principal','InterestRate','Instalments','Frequency','InterestMethod','PrincipalRepaidTillDate','InterestPaidTillDate','AsOnDate'],
    [['L-101','Sunita Devi','Agriculture','2026-03-10','10000','12','10','Monthly','reducing','3000','450','2026-09-30']]
  ));
}
// Finds exactly one member by name (case-insensitive) — ambiguous or missing names are reported
// per row rather than guessed, so a balance can never land on the wrong person.
function bulkFindMemberByName(name){
  const key = String(name||'').trim().toLowerCase();
  if(!key) return {err:'MemberName is required'};
  const hits = DB.members.filter(x=>x.name.trim().toLowerCase()===key);
  if(!hits.length) return {err:'Member "'+name+'" not found — import Members first, spelled exactly the same'};
  if(hits.length>1) return {err:'More than one member is named "'+name+'" — make the names unique first'};
  return {m:hits[0]};
}
function bulkImportOpeningSavingsFile(){
  const inp = document.getElementById('bulkImportOpenSavFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI(); const seen = {};
    u.openSav = objs.map(o=>{
      const errors = [];
      const f = bulkFindMemberByName(o.MemberName); if(f.err) errors.push(f.err);
      const amount = Math.round((parseFloat(o.SavingsBalance)||0)*100)/100;
      if(!(amount>0)) errors.push('SavingsBalance must be a positive number');
      const date = o.AsOnDate||'';
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('AsOnDate must be YYYY-MM-DD');
      else if(date>todayStr()) errors.push('AsOnDate cannot be in the future');
      if(f.m){
        if(seen[f.m.id]) errors.push('Member appears more than once in this file'); seen[f.m.id]=true;
        if(DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.type==='Opening Savings' && t.memberId===f.m.id)) errors.push('Opening savings already imported for this member');
      }
      return { memberId:f.m?f.m.id:'', memberName:o.MemberName||'', amount, date, errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportOpeningSavings(){
  const u = bulkImportUI(); if(!u.openSav || !u.openSav.length) return;
  const snap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), seq:DB.seq };
  let posted=0, skipped=0; const reasons=[];
  try{
    u.openSav.forEach(r=>{
      if(r.errors.length){ skipped++; return; }
      const rowSnap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), seq:DB.seq };
      try{
        postTxn({date:r.date, type:'Opening Savings', debit:'SHG_FUND', credit:'MEMBER_SAVINGS', amount:r.amount, memberId:r.memberId, narration:'Opening savings balance brought forward (bulk import)'});
        posted++;
      }catch(e){ DB.transactions.length=rowSnap.txnLen; DB.auditLog=rowSnap.auditLog; DB.seq=rowSnap.seq; skipped++; reasons.push(r.memberName+': '+e.message); }
    });
    logAudit('BULK_IMPORT_OPENING_SAVINGS', posted+' member opening savings balance(s) imported; '+skipped+' skipped'+(reasons.length?(' ('+reasons.join('; ')+')'):''));
    saveDBOrThrow();
  }catch(e){
    DB.transactions.length=snap.txnLen; DB.auditLog=snap.auditLog; DB.seq=snap.seq;
    flash('error','Import could not be saved. Nothing was imported. ('+e.message+')'); u.openSav=null; render(); return;
  }
  flash(skipped?'error':'ok', posted+' opening savings balance(s) imported.'+(skipped?(' '+skipped+' row(s) skipped.'+(reasons.length?' '+reasons.join('; '):'')):''));
  u.openSav = null; render();
}
function bulkImportExistingLoansFile(){
  const inp = document.getElementById('bulkImportLoansFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI(); const seenKeys = [];
    u.loans = objs.map(o=>{
      const errors = [];
      const f = bulkFindMemberByName(o.MemberName); if(f.err) errors.push(f.err);
      const isDate = s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');
      const disb = o.DisbursementDate||'', asOn = o.AsOnDate||'';
      if(!isDate(disb)) errors.push('DisbursementDate must be YYYY-MM-DD');
      if(!isDate(asOn)) errors.push('AsOnDate must be YYYY-MM-DD');
      else if(asOn>todayStr()) errors.push('AsOnDate cannot be in the future');
      if(isDate(disb) && isDate(asOn) && asOn<disb) errors.push('AsOnDate cannot be before DisbursementDate');
      const principal = Math.round((parseFloat(o.Principal)||0)*100)/100;
      if(!(principal>0)) errors.push('Principal must be a positive number');
      const rate = parseFloat(o.InterestRate);
      if(isNaN(rate) || rate<0 || rate>60) errors.push('InterestRate must be a number between 0 and 60');
      const inst = parseInt(o.Instalments,10);
      if(!(inst>=1 && inst<=360)) errors.push('Instalments must be a whole number of 1 or more');
      const frequency = ['Monthly','Weekly','Fortnightly'].find(x=>x.toLowerCase()===String(o.Frequency||'Monthly').trim().toLowerCase());
      if(!frequency) errors.push('Frequency must be Monthly, Weekly or Fortnightly');
      const interestMethod = String(o.InterestMethod||'reducing').trim().toLowerCase();
      if(!['flat','reducing'].includes(interestMethod)) errors.push('InterestMethod must be flat or reducing');
      const repaid = Math.round((parseFloat(o.PrincipalRepaidTillDate)||0)*100)/100;
      const intPaid = Math.round((parseFloat(o.InterestPaidTillDate)||0)*100)/100;
      if(repaid<0 || intPaid<0) errors.push('Repaid amounts cannot be negative');
      if(principal>0 && repaid>=principal) errors.push('Loan is already fully repaid — fully repaid loans need not be imported');
      if(f.m && isDate(disb)){
        const key = f.m.id+'|'+disb+'|'+principal;
        if(seenKeys.includes(key)) errors.push('Same loan appears twice in this file'); seenKeys.push(key);
        if(DB.loans.some(l=>l.memberId===f.m.id && l.disbursementDate===disb && Math.abs(l.principal-principal)<0.005)) errors.push('A loan with the same member, date and principal already exists');
      }
      return { legacyRef:o.LoanRef||'', memberId:f.m?f.m.id:'', memberName:o.MemberName||'', purpose:o.Purpose||'', disb, asOn, principal, rate, inst, frequency, interestMethod, repaid, intPaid, errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportExistingLoans(){
  const u = bulkImportUI(); if(!u.loans || !u.loans.length) return;
  const snap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), loansLen:DB.loans.length, seq:DB.seq };
  let posted=0, skipped=0; const reasons=[];
  try{
    u.loans.forEach(r=>{
      if(r.errors.length){ skipped++; return; }
      const rowSnap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), loansLen:DB.loans.length, seq:DB.seq };
      try{
        const loan = { id:nextId('LOAN'), memberId:r.memberId, purpose:r.purpose, sanctionDate:r.disb, disbursementDate:r.disb,
          principal:r.principal, interestRate:r.rate, instalments:r.inst, frequency:r.frequency, interestMethod:r.interestMethod,
          status:'Active', nextDueDate:'', legacyRef:r.legacyRef, importedOpening:true };
        DB.loans.push(loan);
        const base = {date:r.asOn, type:'Opening Loan', memberId:r.memberId, loanId:loan.id};
        postTxn(Object.assign({}, base, {debit:'MEMBER_LOANS', credit:'SHG_FUND', amount:r.principal, narration:'Existing loan brought forward — original principal'+(r.legacyRef?(' (Ref '+r.legacyRef+')'):'')+' (bulk import)'}));
        if(r.repaid>0) postTxn(Object.assign({}, base, {debit:'SHG_FUND', credit:'MEMBER_LOANS', amount:r.repaid, narration:'Existing loan brought forward — principal repaid till '+r.asOn+' (bulk import)'}));
        if(r.intPaid>0) postTxn(Object.assign({}, base, {debit:'SHG_FUND', credit:'INTEREST_INCOME', amount:r.intPaid, narration:'Existing loan brought forward — interest paid till '+r.asOn+' (bulk import)'}));
        const nxt = generateLoanSchedule(loan.id, r.asOn).find(s=>s.status!=='Paid');
        loan.nextDueDate = nxt ? nxt.dueDate : '';
        logAudit('BULK_IMPORT_LOAN', loan.id+' ('+r.memberName+') imported — principal '+rupee(r.principal)+', repaid '+rupee(r.repaid)+', outstanding '+rupee(r.principal-r.repaid));
        posted++;
      }catch(e){ DB.transactions.length=rowSnap.txnLen; DB.auditLog=rowSnap.auditLog; DB.loans.length=rowSnap.loansLen; DB.seq=rowSnap.seq; skipped++; reasons.push(r.memberName+': '+e.message); }
    });
    logAudit('BULK_IMPORT_LOANS', posted+' existing loan(s) imported; '+skipped+' skipped'+(reasons.length?(' ('+reasons.join('; ')+')'):''));
    saveDBOrThrow();
  }catch(e){
    DB.transactions.length=snap.txnLen; DB.auditLog=snap.auditLog; DB.loans.length=snap.loansLen; DB.seq=snap.seq;
    flash('error','Import could not be saved. Nothing was imported. ('+e.message+')'); u.loans=null; render(); return;
  }
  flash(skipped?'error':'ok', posted+' existing loan(s) imported.'+(skipped?(' '+skipped+' row(s) skipped.'+(reasons.length?' '+reasons.join('; '):'')):''));
  u.loans = null; render();
}
/* ---- Download-all templates + migration instructions (shared by Bulk Import screen, Help and Ask AI) ---- */
const MIGRATION_STEPS_EN = [
  'Set the SHG\'s Opening Cash / Bank balances in Settings first (the date should be your cut-off date).',
  'Members: download the Members template, fill one row per member from your register, save as CSV and upload. Use exact, unique names.',
  'Opening Savings: one row per member with the total savings accumulated as on the cut-off date (AsOnDate). MemberName must match the Members list exactly. A member can be imported only once.',
  'Existing Loans: one row per running loan with its ORIGINAL terms (disbursement date, principal, rate, instalments, frequency, method) plus principal and interest repaid till AsOnDate. Fully repaid loans need not be imported.',
  'Preview each file, fix any rows marked in red, then click Confirm Import. Nothing is saved until you confirm; rows with issues are skipped.',
  'Afterwards check Trial Balance and Data Quality Check, then start recording new meetings in the app from the cut-off date onwards. Do not re-enter old meetings.'
];
const MIGRATION_STEPS_HI = [
  'सबसे पहले सेटिंग्स में एसएचजी का प्रारंभिक नकद / बैंक शेष दर्ज करें (तिथि आपकी कट-ऑफ तिथि हो)।',
  'सदस्य: सदस्य टेम्पलेट डाउनलोड करें, रजिस्टर से हर सदस्य की एक पंक्ति भरें, CSV के रूप में सहेजें और अपलोड करें। सटीक और अद्वितीय नाम लिखें।',
  'प्रारंभिक बचत: हर सदस्य की एक पंक्ति, कट-ऑफ तिथि (AsOnDate) तक की कुल जमा बचत के साथ। MemberName सदस्य सूची से हूबहू मेल खाना चाहिए। एक सदस्य केवल एक बार आयात हो सकता है।',
  'मौजूदा ऋण: हर चालू ऋण की एक पंक्ति — मूल शर्तें (वितरण तिथि, मूलधन, ब्याज दर, किस्तें, आवृत्ति, पद्धति) और AsOnDate तक चुकाया गया मूलधन व ब्याज। पूरी तरह चुकाए ऋण आयात करना आवश्यक नहीं।',
  'हर फ़ाइल का पूर्वावलोकन देखें, लाल चिह्नित पंक्तियाँ सुधारें, फिर Confirm Import दबाएँ। पुष्टि तक कुछ सहेजा नहीं जाता; त्रुटि वाली पंक्तियाँ छोड़ दी जाती हैं।',
  'इसके बाद Trial Balance और Data Quality Check देखें, फिर कट-ऑफ तिथि के बाद की नई बैठकें ऐप में दर्ज करें। पुरानी बैठकें दोबारा दर्ज न करें।'
];
function migrationHelpTextEN(){ return 'To bring in an SHG that is already running, open Bulk Data Import (📥) from the left menu and follow these steps in order: '+MIGRATION_STEPS_EN.map((x,i)=>(i+1)+') '+x).join(' ')+' Use "Download all templates" there to get one Excel-openable file with a sheet per template plus an Instructions sheet, or the four CSV files.'; }
function migrationHelpTextHI(){ return 'पहले से चल रहे एसएचजी का डेटा लाने के लिए बाएँ मेनू से Bulk Data Import (📥) खोलें और इन चरणों को क्रम से करें: '+MIGRATION_STEPS_HI.map((x,i)=>(i+1)+') '+x).join(' ')+' वहाँ "Download all templates" से हर टेम्पलेट की अलग शीट और Instructions शीट वाली एक Excel-फ़ाइल, या चारों CSV फ़ाइलें प्राप्त करें।'; }
function importTemplateSheets(){
  return [
    {name:'Instructions', headers:['Step','What to do'], rows:MIGRATION_STEPS_EN.map((x,i)=>[String(i+1),x]).concat([['Note','Excel: after filling a sheet, use File > Save As > CSV (Comma delimited) for that sheet, then upload the .csv in the matching section. Dates must be YYYY-MM-DD. Delete the sample row before uploading.']])},
    {name:'1_Members', headers:['Name','Gender','Relation','FatherHusband','Mobile','Email','Village','DOJ','Status','Occupation','Nominee','BankAccno','BankIfsc'], rows:[['Sunita Devi','Female','W/o','Ram Lal','9876543210','sunita.devi@example.com','Rampur','2025-04-01','Active','Agriculture','Geeta Devi','','']]},
    {name:'2_Opening_Savings', headers:['MemberName','SavingsBalance','AsOnDate'], rows:[['Sunita Devi','4500','2026-09-30']]},
    {name:'3_Existing_Loans', headers:['LoanRef','MemberName','Purpose','DisbursementDate','Principal','InterestRate','Instalments','Frequency','InterestMethod','PrincipalRepaidTillDate','InterestPaidTillDate','AsOnDate'], rows:[['L-101','Sunita Devi','Agriculture','2026-03-10','10000','12','10','Monthly','reducing','3000','450','2026-09-30']]},
    {name:'4_Transactions', headers:['Date','Type','DebitAccount','CreditAccount','Amount','MemberName','Narration'], rows:[['2025-04-05','Journal','CASH','MEMBER_SAVINGS','100','Sunita Devi','Opening savings balance brought forward']]}
  ];
}
function importTemplatesToSpreadsheetXML(sheets){
  const x = v => String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  let out = '<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#DDEBF7" ss:Pattern="Solid"/></Style></Styles>\n';
  sheets.forEach(sh=>{
    out += '<Worksheet ss:Name="'+x(sh.name)+'"><Table>';
    out += '<Row>'+sh.headers.map(h=>'<Cell ss:StyleID="h"><Data ss:Type="String">'+x(h)+'</Data></Cell>').join('')+'</Row>';
    sh.rows.forEach(r=>{ out += '<Row>'+r.map(v=>'<Cell><Data ss:Type="String">'+x(v)+'</Data></Cell>').join('')+'</Row>'; });
    out += '</Table></Worksheet>\n';
  });
  return out+'</Workbook>';
}
function downloadAllImportTemplatesExcel(){
  downloadFile('SHG_Data_Upload_Templates.xls', importTemplatesToSpreadsheetXML(importTemplateSheets()), 'application/vnd.ms-excel');
}
function downloadAllImportTemplatesCSV(){
  downloadMembersImportTemplate();
  setTimeout(downloadOpeningSavingsImportTemplate, 400);
  setTimeout(downloadExistingLoansImportTemplate, 800);
  setTimeout(downloadTransactionsImportTemplate, 1200);
}
function migrationInstructionsHTML(){
  return `<ol style="margin:6px 0 0 18px;padding:0;font-size:13.5px;line-height:1.5">${MIGRATION_STEPS_EN.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>`;
}
function viewBulkImport(){
  const u = bulkImportUI();
  let html = `<div class="section-title"><h2>Bulk Data Import</h2></div>`;
  html += `<div class="msg info">Bring existing records in from Excel/CSV instead of typing every entry one at a time. Download a template below, fill it in Excel (save as CSV — Excel opens .csv files directly), then upload it here. Nothing is saved until you review the preview and click Confirm Import.</div>`;
  html += `<div class="card"><h3>Download all templates</h3>
    <div class="row"><button class="btn" onclick="downloadAllImportTemplatesExcel()">Download all (Excel file, one sheet per template)</button><button class="btn secondary" onclick="downloadAllImportTemplatesCSV()">Download all 4 CSV files</button></div>
    <details style="margin-top:10px" open><summary class="hint" style="cursor:pointer"><b>How to upload an existing SHG's data — step by step</b></summary>${migrationInstructionsHTML()}
    <p class="hint" style="margin-top:8px">The Excel file includes an Instructions sheet. The app reads only CSV: open a sheet in Excel and use Save As → CSV for each one before uploading. Dates are YYYY-MM-DD. Delete the sample row first.</p></details></div>`;

  html += `<div class="card"><h3>1. Members</h3>
    <p class="hint">Bulk-add members from your existing register. Same fields as Add Member. Subject to the ${SHG_MIN_MEMBERS}–${SHG_MAX_MEMBERS} member cap.</p>
    <div class="row"><button class="btn secondary" onclick="downloadMembersImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportMembersFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportMembersFile()">Preview File</button></div>`;
  if(u.members){
    const errCount = u.members.filter(m=>m.errors.length).length;
    html += tbl(['Name','Gender','Relation','Father/Husband','DOJ','Status','Issues'], u.members.map(m=>[
      esc(m.name), esc(m.gender), esc(m.relation), esc(m.fatherHusband), esc(m.doj), esc(m.status),
      m.errors.length ? badge(m.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.members.length} row(s) parsed — ${u.members.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportMembers()">Confirm Import (${u.members.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().members=null;render();">Cancel</button>`;
  }
  html += `</div>`;

  html += `<div class="msg info"><b>Migrating an SHG that is already running?</b> Do these in order: (1) Opening Cash / Bank in Settings, (2) Members, (3) Opening Savings, (4) Existing Loans. Together they bring the group's position as on a cut-off date into the books — you do not need to re-enter old meetings. Everything goes through the normal posting engine against SHG Fund/Capital, so the Trial Balance stays balanced. Interest already paid on imported loans is shown as interest income in the As-On month.</div>`;
  html += `<div class="card"><h3>2. Opening Savings Balance per Member</h3>
    <p class="hint">One row per member: the total savings she has accumulated as on the cut-off date (AsOnDate). MemberName must match the Members list exactly. A member can be imported only once.</p>
    <div class="row"><button class="btn secondary" onclick="downloadOpeningSavingsImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportOpenSavFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportOpeningSavingsFile()">Preview File</button></div>`;
  if(u.openSav){
    const errCount = u.openSav.filter(r=>r.errors.length).length;
    html += tbl(['Member','Savings Balance','As On','Issues'], u.openSav.map(r=>[
      esc(r.memberName), rightCell(r.amount?rupee(r.amount):'—'), esc(r.date),
      r.errors.length ? badge(r.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.openSav.length} row(s) parsed — ${u.openSav.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportOpeningSavings()">Confirm Import (${u.openSav.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().openSav=null;render();">Cancel</button>`;
  }
  html += `</div>`;

  html += `<div class="card"><h3>3. Existing Loans (part-repaid)</h3>
    <p class="hint">One row per running member loan, with its ORIGINAL terms plus how much principal and interest has been repaid up to AsOnDate. The app rebuilds the repayment schedule from the original disbursement date, so dues and arrears after the cut-off date are calculated correctly. Frequency: Monthly / Weekly / Fortnightly. InterestMethod: flat or reducing. LoanRef (your old register number) is optional. Fully repaid loans need not be imported.</p>
    <div class="row"><button class="btn secondary" onclick="downloadExistingLoansImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportLoansFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportExistingLoansFile()">Preview File</button></div>`;
  if(u.loans){
    const errCount = u.loans.filter(r=>r.errors.length).length;
    html += tbl(['Member','Ref','Disbursed','Principal','Repaid','Outstanding','As On','Issues'], u.loans.map(r=>[
      esc(r.memberName), esc(r.legacyRef||'—'), esc(r.disb), rightCell(r.principal?rupee(r.principal):'—'), rightCell(rupee(r.repaid)), rightCell(rupee(Math.max(0,r.principal-r.repaid))), esc(r.asOn),
      r.errors.length ? badge(r.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.loans.length} row(s) parsed — ${u.loans.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportExistingLoans()">Confirm Import (${u.loans.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().loans=null;render();">Cancel</button>`;
  }
  html += `</div>`;

  html += `<div class="card"><h3>4. Transactions / Journal (historical postings)</h3>
    <p class="hint">Bulk-post historical entries (opening savings, past deposits, fines, etc.) through the same double-entry posting engine used everywhere in this app — Trial Balance and Data Quality apply exactly as they would to entries made individually. MemberName is optional — leave it blank for entries that are not tied to one member.</p>
    <div class="row"><button class="btn secondary" onclick="downloadTransactionsImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportTxnFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportTransactionsFile()">Preview File</button></div>`;
  if(u.txns){
    const errCount = u.txns.filter(t=>t.errors.length).length;
    html += tbl(['Date','Type','Debit','Credit','Amount','Member','Issues'], u.txns.map(t=>[
      esc(t.date), esc(t.type), esc(t.debit), esc(t.credit), rightCell(t.amount?rupee(t.amount):'—'), esc(t.memberName||'—'),
      t.errors.length ? badge(t.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.txns.length} row(s) parsed — ${u.txns.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportTransactions()">Confirm Import (${u.txns.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().txns=null;render();">Cancel</button>`;
  }
  html += `<details style="margin-top:10px"><summary class="hint" style="cursor:pointer">Valid account codes for DebitAccount / CreditAccount</summary>
    ${tbl(['Code','Label'], allLedgerCodes().map(c=>[c, esc(accountLabel(c))]))}
  </details>`;
  html += `</div>`;
  return html;
}
function viewBackup(){
  let html = `<div class="section-title"><h2>Backup & Restore</h2></div>`;
  const bDays = daysSince(DB.settings.lastBackupAt);
  const su = storageUsageInfo();
  html += `<div class="card"><h3>Device Storage Used by this App</h3>
    <div class="grid cols3">
      ${stat('Total Storage (typical browser quota)', formatBytes(su.totalBytes))}
      ${stat("Used by this App's Data", formatBytes(su.usedBytes)+' ('+su.usedPct+'%)')}
      ${stat('Remaining', formatBytes(su.remainingBytes))}
    </div>
    <p class="hint" style="margin-top:8px">Browsers typically allow about 5MB of local storage per app/site — there is no way for a web app to read the exact figure your browser enforces, so this is an estimate against that common limit, not a guarantee. ${su.usedPct>=80?'<b>You are approaching the typical storage limit</b> — take a backup now and consider archiving older data.':'Well within the typical limit for now.'}</p>
  </div>`;
  html += `<div class="card"><h3>Export Full Backup</h3><p class="hint">Downloads a single JSON file containing all members, meetings, transactions, loans, CIF, grading history and settings.</p>
    <p class="hint">${DB.settings.lastBackupAt ? ('Last backup: '+fmtDate(DB.settings.lastBackupAt.slice(0,10))+' ('+bDays+' day(s) ago)') : 'No backup has been taken yet on this device.'}</p>
    <button class="btn" onclick="exportBackup();render();">Download Backup (.json)</button></div>`;
  html += `<div class="card"><h3>Restore from Backup</h3><p class="hint">Restoring replaces ALL current data on this device. Export a backup first if unsure.</p>
    <input type="file" id="restoreFile" accept="application/json">
    <button class="btn danger" style="margin-top:8px" onclick="restoreBackup()">Restore from File</button></div>`;
  html += `<div class="card"><h3>Import / Upload Additional Data (Merge)</h3><p class="hint">Adds members, loans, transactions, meetings, CIF, Revolving Fund and Bank Loan (TL/CC) entries from a JSON file to what's already here — existing data is kept, nothing is overwritten. Use this to bring in more test entries (e.g. an edited copy of a sample data file, or the file downloaded from Complete Sample Data below) without starting over. Records whose ID already exists are skipped, not duplicated.</p>
    <input type="file" id="importFile" accept="application/json">
    <button class="btn secondary" style="margin-top:8px" onclick="importMergeJSON()">Import &amp; Merge</button></div>`;
  html += `<div class="card"><h3>Sample Demo Data</h3><p class="hint">${DB.settings.demoDataLoaded ? 'Demo data is currently loaded in the app.' : 'Adds a clearly-labelled DEMO SHG with sample members, meetings, savings and loans so you can explore the app before entering real records.'}</p>
    ${DB.settings.demoDataLoaded ? `<button class="btn secondary danger" onclick="clearDemoData()">Clear Demo Data</button>` : `<button class="btn secondary" onclick="loadDemoData()">Load Sample Demo Data</button>`}</div>`;
  html += `<div class="card"><h3>Complete Sample Data (Learning — every field filled)</h3><p class="hint">${DB.settings.sampleDataLoaded ? 'Complete Sample Data is currently loaded in the app.' : 'A separate, fully-filled sample SHG (independent of the Sample Demo Data above): 15 members with every field completed, monthly meetings with agenda from 1-Apr-2025 to date, ₹100/member/month savings, member loans with repayments, a Revolving Fund receipt (₹20,000), a CIF tranche (₹1,50,000) and BOTH a Term Loan and a Cash Credit facility borrowed by the SHG — clearly tagged internally as SAMPLE.'}</p>
    <div class="row">
      ${DB.settings.sampleDataLoaded ? `<button class="btn secondary danger" onclick="clearSampleData()">Clear Sample Data</button>` : `<button class="btn secondary" onclick="loadCompleteSampleData()">Load Complete Sample Data</button>`}
      <button class="btn secondary" onclick="downloadSampleDataJSON()">Download Sample Data (.json)</button>
    </div>
    <p class="hint" style="margin-top:6px">After clearing it from the app, the downloaded file can be brought back in any time via "Import / Upload Additional Data (Merge)" above, purely for verification/learning.</p></div>`;
  html += `<div class="card"><h3>Reset Application</h3><p class="hint">Permanently erases all data on this device and starts fresh.</p>
    <button class="btn danger" onclick="resetApp()">Erase All Data</button></div>`;
  return html;
}
// Merges records from an uploaded JSON file into the current DB, keyed by their own id —
// unlike Restore (which replaces everything), this only ADDS records whose id isn't already
// present, so it's safe to use for bringing in extra test entries without disturbing real data.
function importMergeJSON(){
  const inp = document.getElementById('importFile');
  if(!inp.files.length){ alert('Choose a JSON file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const data = JSON.parse(e.target.result);
      const counts = {members:0, loans:0, transactions:0, meetings:0, cif:0, revolvingFund:0, bankLoans:0, skipped:0};
      let maxSeq = DB.seq||1;
      const bumpSeq = id => { const m = String(id).match(/(\d+)$/); if(m) maxSeq = Math.max(maxSeq, parseInt(m[1],10)+1); };

      (data.members||[]).forEach(m=>{
        if(DB.members.some(x=>x.id===m.id)){ counts.skipped++; return; }
        DB.members.push(m); counts.members++; bumpSeq(m.id);
      });
      (data.loans||[]).forEach(l=>{
        if(DB.loans.some(x=>x.id===l.id)){ counts.skipped++; return; }
        DB.loans.push(l); counts.loans++; bumpSeq(l.id);
      });
      (data.meetings||[]).forEach(mt=>{
        if(DB.meetings.some(x=>x.id===mt.id)){ counts.skipped++; return; }
        DB.meetings.push(mt); counts.meetings++; bumpSeq(mt.id);
      });
      (data.cif||[]).forEach(c=>{ DB.cif.push(c); counts.cif++; });
      // Revolving Fund entries carry no id of their own (same as when entered through Record RF
      // Received), so — like CIF above — they are simply appended, never de-duplicated by id.
      (data.revolvingFund||[]).forEach(r=>{ DB.revolvingFund.push(r); counts.revolvingFund++; });
      // Bank Loan (TL/CC) facilities DO carry their own id (BKLN-...), so they are de-duplicated
      // the same way Members/Loans/Meetings/Transactions are.
      (data.bankLoans||[]).forEach(b=>{
        if(DB.bankLoans.some(x=>x.id===b.id)){ counts.skipped++; return; }
        DB.bankLoans.push(b); counts.bankLoans++; bumpSeq(b.id);
      });
      (data.transactions||[]).forEach(t=>{
        if(DB.transactions.some(x=>x.id===t.id)){ counts.skipped++; return; }
        DB.transactions.push(t); counts.transactions++; bumpSeq(t.id);
      });
      if(data.expenseCategories) data.expenseCategories.forEach(c=>{ if(!DB.expenseCategories.includes(c)) DB.expenseCategories.push(c); });
      if(data.grading && data.grading.history) Object.keys(data.grading.history).forEach(ym=>{ if(!DB.grading.history[ym]) DB.grading.history[ym] = data.grading.history[ym]; });
      DB.seq = maxSeq;
      // If this merge actually brought in Complete-Sample-Data or Demo-Data tagged records (e.g.
      // bringing a "Download Sample Data (.json)" file back in after Clear Sample Data), the
      // Backup & Restore screen's own "currently loaded" card should say so too — otherwise it
      // keeps showing "Load Complete Sample Data" even though sample records are now sitting right
      // there in every menu, which would be confusing. This never OVERWRITES an already-true flag.
      if(DB.members.some(m=>m.sample) || DB.loans.some(l=>l.sample) || DB.transactions.some(t=>t.sample)) DB.settings.sampleDataLoaded = true;
      if(DB.members.some(m=>m.demo) || DB.loans.some(l=>l.demo) || DB.transactions.some(t=>t.demo)) DB.settings.demoDataLoaded = true;

      const tb = generateTrialBalance();
      logAudit('IMPORT_MERGE', counts.members+' member(s), '+counts.loans+' loan(s), '+counts.meetings+' meeting(s), '+counts.bankLoans+' bank facility(ies), '+counts.transactions+' transaction(s) imported; '+counts.skipped+' duplicate(s) skipped');
      let msg = 'Imported '+counts.members+' member(s), '+counts.loans+' loan(s), '+counts.meetings+' meeting(s), '+counts.cif+' CIF tranche(s), '+counts.revolvingFund+' Revolving Fund entr(y/ies), '+counts.bankLoans+' bank facility(ies), '+counts.transactions+' transaction(s)'+(counts.skipped?(' — '+counts.skipped+' duplicate id(s) skipped'):'')+'.';
      if(tb.diff!==0) msg += ' Note: Trial Balance now shows a difference of '+rupee(Math.abs(tb.diff))+' — check Data Quality if you imported transactions without their related records.';
      flash(tb.diff!==0?'error':'ok', msg);
      render();
    }catch(err){ alert('Import failed: '+err.message); }
  };
  reader.readAsText(inp.files[0]);
}
function exportBackup(){
  if(PRACTICE.on){ alert('Practice mode: backup is disabled so sample data never mixes with your real books.'); return; }
  downloadFile('shg_backup_'+todayStr()+'.json', JSON.stringify(DB,null,2), 'application/json');
  DB.settings.lastBackupAt = nowStamp();
  logAudit('BACKUP_EXPORT','Full backup downloaded');
}
function restoreBackup(){
  if(PRACTICE.on){ alert('Practice mode: leave practice first.'); return; }
  const inp = document.getElementById('restoreFile');
  if(!inp.files.length){ alert('Choose a backup .json file first.'); return; }
  if(!confirm('This will replace ALL current data. Continue?')) return;
  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const data = JSON.parse(e.target.result);
      if(!data.members || !data.transactions) throw new Error('This does not look like a valid backup file.');
      // A full backup (from "Export Backup" below) always carries its own `profile` and `settings`
      // — a partial file such as the one "Download Sample Data (.json)" or "Complete Sample Data"
      // produces never does, since those are deliberately just the record arrays, meant for
      // "Import / Upload Additional Data (Merge)" above, not a full restore. Catching that here,
      // with a specific, actionable message, is far better than letting DB get overwritten with a
      // half-shaped object and crashing moments later on some unrelated missing field.
      if(!data.profile || !data.settings){
        throw new Error('This file looks like a partial export (e.g. from "Complete Sample Data" or a Merge file), not a full backup — it is missing the SHG Profile/Settings a full backup always has. Use "Import / Upload Additional Data (Merge)" above for this file instead. "Restore from Backup" only works with a file downloaded from "Export Backup" below.');
      }
      DB = data;
      // Bring an older full backup's shape up to date (it may predate a field introduced since it
      // was taken — e.g. DB.auditLog, DB.revolvingFund, DB.bankLoans) instead of crashing on the
      // first missing one. See migrateDB() — the same function normal start-up uses.
      migrateDB();
      logAudit('BACKUP_RESTORE','Data restored from backup file');
      flash('ok','Backup restored.'); render();
    }catch(err){ alert('Restore failed: '+err.message); }
  };
  reader.readAsText(inp.files[0]);
}
function resetApp(){
  if(!confirm('This will permanently erase ALL data on this device. This cannot be undone. Continue?')) return;
  if(!confirm('Are you absolutely sure? Consider exporting a backup first.')) return;
  DB = freshDB(); saveDB(); flash('ok','Application data has been reset.'); ROUTE='dashboard'; render();
}

/* ============================================================ SETTINGS */
function viewSettings(){
  let html = `<div class="section-title"><h2>Settings</h2></div>`;
  html += `<div class="card"><h3>Current User</h3><form onsubmit="return saveUserSettings(event)">
    <div class="row">
      <div class="field"><label>Name</label><input name="currentUserName" value="${esc(DB.settings.currentUserName)}"></div>
      <div class="field"><label>Role</label><select name="currentUserRole">${ROLES.map(r=>`<option ${DB.settings.currentUserRole===r?'selected':''}>${r}</option>`).join('')}</select></div>
    </div>
    <button class="btn" type="submit">Save</button>
  </form></div>`;

  html += `<div class="card"><h3>Opening Balances</h3><p class="hint">Posted as a proper journal entry (Debit Cash/Bank, Credit SHG Fund) so the Trial Balance stays correct. Saving again replaces the earlier opening entry via a reversal, never a silent overwrite.</p><form onsubmit="return saveOpening(event)">
    <div class="row">
      <div class="field"><label>Opening Cash ₹</label><input type="number" step="0.01" name="openingCash" value="${DB.settings.openingCash||0}"></div>
      <div class="field"><label>Opening Bank ₹</label><input type="number" step="0.01" name="openingBank" value="${DB.settings.openingBank||0}"></div>
      <div class="field"><label>As on Date</label><input type="date" name="openingDate" value="${esc(DB.settings.openingDate||todayStr())}"></div>
    </div>
    <button class="btn" type="submit">Save</button>
  </form></div>`;

  html += `<div class="card"><h3>Expense Categories</h3>
    ${DB.expenseCategories.map((c,i)=>`<span class="badge grey" style="margin:2px">${esc(c)} <a style="cursor:pointer;color:var(--red)" onclick="removeExpCat(${i})">×</a></span>`).join(' ')}
    <form onsubmit="return addExpCat(event)" style="margin-top:10px"><div class="row"><div class="field" style="flex:2"><input name="cat" placeholder="New category name" required></div><button class="btn secondary" type="submit">Add</button></div></form>
  </div>`;

  html += `<div class="card"><h3>Monthly / Annual Closing</h3>
    <p class="hint">For the full validation checklist (Trial Balance, cash/bank, loans, CIF, savings, data quality) use <a style="cursor:pointer" onclick="go('closing')">Month-End Closing</a>. This quick control does the same thing without the checklist view.</p>
    <div class="row"><div class="field"><label>Close Month</label><input type="month" id="closeMonth" value="${monthKey(todayStr())}"></div>
    <button class="btn secondary" style="align-self:flex-end;height:38px" onclick="closePeriod()">Close Period</button></div>
    <p class="hint">Closed periods: ${DB.closedPeriods.length?DB.closedPeriods.join(', '):'none'}</p>
    ${DB.closedPeriods.length?`<div class="row"><div class="field"><label>Reopen Month</label><select id="reopenMonth">${DB.closedPeriods.map(p=>`<option>${p}</option>`).join('')}</select></div><button class="btn secondary danger" style="align-self:flex-end;height:38px" onclick="reopenPeriod()">Reopen</button></div>`:''}
  </div>`;

  html += `<div class="card"><h3>Grading Framework Version</h3><form onsubmit="return saveGradingVersion(event)">
    <div class="field"><label>Version Label</label><input name="ruleVersion" value="${esc(DB.grading.ruleVersion)}"></div>
    <p class="hint">Changing this label does not alter previously saved monthly grades — each saved grade permanently records the version used at the time.</p>
    <button class="btn" type="submit">Save</button>
  </form></div>`;

  html += `<div class="card"><h3>AI SHG Manager — AI Mode</h3>
    <p class="hint">AI Status: <b>${esc(aiStatusLabel())}</b>. In <b>Local / Offline</b> mode (the default), the AI SHG Manager answers entirely from this app's own stored data and calculation functions on this device — no data leaves it, no internet is required, and nothing ever breaks if no API is configured. <b>External AI</b> is strictly optional and, if you turn it on, is used only to phrase richer natural-language explanations — it is never used for accounting, validation, grading, loan calculations or LokOS preparation, all of which always come from this app's own engine. If External AI is selected but unreachable, misconfigured or fails for any reason, the app automatically falls back to Local AI and says so.</p>
    <form onsubmit="return saveAISettings(event)">
      <div class="field"><label>AI Mode</label><select name="aiMode" onchange="document.getElementById('aiExternalFields').style.display=this.value==='external'?'':'none'">
        <option value="local" ${DB.settings.aiMode!=='external'?'selected':''}>Local / Offline — Default</option>
        <option value="external" ${DB.settings.aiMode==='external'?'selected':''}>External AI — Optional</option>
      </select></div>
      <div id="aiExternalFields" style="display:${DB.settings.aiMode==='external'?'':'none'}">
        <div class="row">
          <div class="field"><label>Provider Name (label only)</label><input name="aiApiProvider" value="${esc(DB.settings.aiApiProvider||'')}" placeholder="e.g. OpenAI / Azure / your own service"></div>
          <div class="field"><label>API Endpoint URL</label><input name="aiApiEndpoint" value="${esc(DB.settings.aiApiEndpoint||'')}" placeholder="https://your-ai-provider.example/endpoint"></div>
        </div>
        <div class="field"><label>API Key</label><input type="password" name="aiApiKey" value="${esc(DB.settings.aiApiKey||'')}" placeholder="Stored only in this browser's local storage — never hard-coded in this file" autocomplete="off"></div>
        <p class="hint">Only minimum, non-identifying figures (balances, counts, totals) are ever sent to this endpoint — never Aadhaar numbers, mobile numbers, bank account numbers, addresses or member names. You will be asked to confirm this once per session before the first External AI request.</p>
      </div>
      <button class="btn" type="submit">Save</button>
      ${(DB.settings.aiApiKey||DB.settings.aiMode==='external')?'<button type="button" class="btn secondary" onclick="clearAIKey()">Reset to Local Mode</button>':''}
    </form>
  </div>`;
  return html;
}
function aiExternalConfigured(){ return DB.settings.aiMode==='external' && !!(DB.settings.aiApiEndpoint||'').trim() && !!(DB.settings.aiApiKey||'').trim(); }
function aiStatusLabel(){
  if(DB.settings.aiMode!=='external') return aiT('Local (offline, rule-based — no data leaves this device)','लोकल (ऑफ़लाइन, नियम-आधारित — कोई डेटा इस डिवाइस से बाहर नहीं जाता)');
  if(aiExternalConfigured()) return aiT('External AI configured (','बाहरी एआई कॉन्फ़िगर किया गया (')+esc(DB.settings.aiApiProvider||DB.settings.aiApiEndpoint)+') — '+aiT('falls back to Local automatically if unreachable','अनुपलब्ध होने पर स्वतः लोकल पर वापस आ जाता है');
  return aiT('External AI selected but not fully configured (endpoint/key missing) — using Local for now','बाहरी एआई चयनित है पर पूरी तरह कॉन्फ़िगर नहीं (एंडपॉइंट/कुंजी अनुपलब्ध) — फिलहाल लोकल का उपयोग');
}
function saveAISettings(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  DB.settings.aiMode = (f.get('aiMode')==='external') ? 'external' : 'local';
  DB.settings.aiApiProvider=(f.get('aiApiProvider')||'').trim();
  DB.settings.aiApiEndpoint=(f.get('aiApiEndpoint')||'').trim();
  DB.settings.aiApiKey=(f.get('aiApiKey')||'').trim();
  if(DB.settings.aiMode==='local') AI_EXTERNAL_CONSENTED = false; // re-ask if External is turned on again later
  flash('ok','AI settings saved.'); render(); return false;
}
function clearAIKey(){ DB.settings.aiMode='local'; DB.settings.aiApiProvider=''; DB.settings.aiApiEndpoint=''; DB.settings.aiApiKey=''; AI_EXTERNAL_CONSENTED=false; flash('ok','AI SHG Manager reset to Local mode.'); render(); }
function saveUserSettings(ev){ ev.preventDefault(); const f=new FormData(ev.target); Object.assign(DB.settings, Object.fromEntries(f.entries())); flash('ok','Saved.'); render(); return false; }
function saveOpening(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    postOpeningBalances(f.get('openingCash'), f.get('openingBank'), f.get('openingDate'));
    flash('ok','Opening balances posted.');
  }catch(e){ flash('error', e.message); }
  render(); return false;
}
function addExpCat(ev){ ev.preventDefault(); const f=new FormData(ev.target); const c=f.get('cat').trim(); if(c && !DB.expenseCategories.includes(c)) DB.expenseCategories.push(c); render(); return false; }
function removeExpCat(i){ DB.expenseCategories.splice(i,1); render(); }
function closePeriod(){
  const v = document.getElementById('closeMonth').value; if(!v) return;
  const result = closeMonth(v, false);
  if(!result.ok){
    if(confirm('This month has unresolved critical checks. For the full checklist, use Month-End Closing. Close anyway with an authorised override?')){
      closeMonth(v, true);
      flash('ok', v+' closed with an authorised override — see Month-End Closing for details.');
    } else { flash('error', 'Not closed. Open Month-End Closing to see what needs attention.'); }
  } else {
    flash('ok', v+' closed. Grade: '+(result.grade.gradePending?'Pending':result.grade.grade)+'.');
  }
  render();
}
function reopenPeriod(){ const v = document.getElementById('reopenMonth').value; reopenPeriodFrom('settings', v); }
function saveGradingVersion(ev){ ev.preventDefault(); const f=new FormData(ev.target); DB.grading.ruleVersion=f.get('ruleVersion'); flash('ok','Grading version updated.'); render(); return false; }

/* ============================================================ HELP */
// A running list of newer features, kept here as its own function so it is easy to keep adding
// to as the app grows, and so Help & Training stays in sync with whatever has actually been built —
// every entry below describes a real, working feature in this copy of the app, never a planned one.
function viewHelpFeatures(){
  let html = `<div class="section-title" style="margin-top:18px"><h2>Features at a Glance</h2></div>`;
  const featureItems = [
    ['Panchsutra — The Five Pillars of a Good SHG','The Dashboard always shows a rolling AVERAGE of the last 6 months for the five DAY-NRLM pillars (Regular Meetings, Regular Savings, Regular Inter-loaning, Timely Repayment, Updated Books of Accounts) — so it never flashes a false 0% on day 1 of a new month. To check one specific month instead, open SHG Grading and use the "Panchsutra — Specific Month" picker.'],
    ['Standard SHG Books / Registers (15 Registers)','Registers (Printable) in the left menu auto-prepares all 15 standard DAY-NRLM registers — Members Register, Minutes Book, Savings Register, Internal Loan Register, Loan Repayment Register, Cash Book, Bank Book, General Ledger, Member-wise Ledger, Stock/Asset Register, Receipts & Payments Account, Income & Expenditure Account, Trial Balance, Balance Sheet and Loan/CIF Register — plus the earlier Meeting, Attendance, Interest and Pass Book registers. Every register has View (print preview), Share (WhatsApp/Email-ready text) and Print buttons.'],
    ['Official NABARD SHG Grading (Format 1 & 2)','SHG Grading also reproduces the official NABARD Fresh-Linkage (Format 1) and Repeat-Linkage (Format 2) grading proformas exactly — indicators, allotted marks, formulas and A/B/C/D grade bands — with its own Period From/To picker. Every figure shows "Basis"/"How this was calculated" so nothing is a black box, and CC Ops (interest servicing, overdrawing) auto-computes from your own Cash Credit ledger wherever possible.'],
    ['Difference Guard — No Entry Is Saved If It Creates a Difference','After every entry the app checks that the books still agree: the Trial Balance, the total of all member savings / member loans / CIF against the sum of the individual accounts, and that every entry is linked to its member, loan or CIF. If a NEW entry would create a difference it is NOT saved — nothing changes in your books — and a pop-up shows the reason in plain words. If a difference is already in your data (for example after a restore or import) a pop-up shows the reason with a Fix button, such as \'Fix: reverse entry V-00787\'. The Fix is an audit-trailed reversal, never a deletion, and the books are re-checked straight after. A bank statement balance that does not match the books shows a Fix button that opens Bank Reconciliation. Authorised excess repayments (with a reason) are still allowed and shown only as a warning.'],
    ['Video Tutorials, Field Hints and Punjabi / Hindi / English','Video Tutorials (left menu, or the card at the top of the Dashboard) has 9+ lessons in English, Hindi and Punjabi. Press \'Play video guide\' for an animated, narrated walkthrough with its own language buttons — it works offline. Your own recorded videos (YouTube, Google Drive or .mp4 links) can be added per lesson and language. Under every form field a grey tip shows what to fill with an example, and an orange warning appears at once if the value looks wrong (mobile not 10 digits, IFSC wrong, very large amount, interest rate above 36%, future date). Use the EN / हिं / ਪੰ buttons at the top to change the whole app\'s language. Hindi and Punjabi narration needs a Hindi/Punjabi voice installed on the phone; otherwise the written steps are shown.'],
    ['Easy Mode, Read Aloud and Text Size','Easy Mode (Dashboard → Switch to Easy Mode) replaces the long menu with 8 big picture buttons — Hold a meeting, Members, Savings, Loans, Print statements, Learn by video, Save backup, Ask for help — in simple words, with bigger text and a plain-language summary of cash, bank, savings and loans. Press the orange 🔊 button on any screen to hear it read aloud (Hindi/Punjabi need that voice installed on the phone). Use A / A+ / A++ to change text size. Choose Show all menus at any time to return to the full app; nothing is removed.'],
    ['Daily Entries Upload — Savings, Repayments, Loans, Expenses from One Excel Sheet','Daily Entries Upload (left menu → System) lets you enter a whole period\'s savings, withdrawals, loans given, repayments (principal and interest), fines, expenses, bank deposits, bank interest, donations, CIF received / CIF repayments and Revolving Fund received from ONE Excel sheet. Download the sheet, fill one row per entry (date like 05-10-2026, entry type, member name exactly as in the Members list, amount, Cash/Bank), save it as CSV and choose it. The app first CHECKS every row and lists each problem with its row number — nothing is saved until all rows are correct and you press Post. Then it posts date by date through the normal accounting engine (cash-in before cash-out each day, a withdrawal can never exceed the member\'s balance, a repayment can never exceed the loan balance, cash can never go negative) and can create a meeting record for each date. Cash Book, Bank Book, Ledger, Trial Balance, passbooks, Registers, Grading and Monthly Statements build themselves. The same file cannot be posted twice by mistake. Members must already be in the app; opening balances and old loans go through Bulk Data Import. Bank loans to the SHG (TL/CC) are entered on their own screen.'],
    ['Smart Tools — Loan Health, WhatsApp Passbook, Speak the Meeting, Bank Package, Photo Proof, Compare Groups, Year in Review, Practice Mode','Smart Tools (left menu) add: Loan Health traffic lights, a WhatsApp passbook picture for every member, voice or typed meeting entry that is checked before posting, a one-page Bank-Ready Package, photo proof and a logo for statements, side-by-side comparison of many groups\' backups, a Year in Review, reminders on the Dashboard, and a Practice Mode that saves nothing. All of them read the same books — nothing is entered twice.'],
    ['Automatic Data Quality Checks','After every entry anywhere in the app, Data Quality Check runs automatically. Any critical (red) issue — a negative balance, a Trial Balance mismatch, a mismatched loan schedule — shows as a banner on every screen with a concrete suggested fix, until it is resolved.'],
    ['Cash Can Never Go Negative','The accounting engine itself refuses to post any entry that would take Cash in Hand below zero (except a reversal), so an accidental double-payment or an out-of-order entry is caught immediately, before it ever reaches the ledger.'],
    ['Reducing-Balance Interest Only (New Loans/CIF)','New Loan and new CIF forms now offer only the Reducing-Balance interest method, matching standard SHG/bank practice. Older "Flat"-tagged loans from a restored backup still calculate correctly for backward compatibility.'],
    ['Duplicate-Entry Warnings','The Meeting screen and the Journal Voucher screen both warn (Post Anyway / Cancel) if an entry looks like it may already have been posted — same member, same amount, same/very-close date — catching an accidental double-entry before it is saved, without ever blocking a genuine repeat transaction.'],
    ['Bank Loan / Cash Credit Due-Date Reminders','Once a Term Loan or Cash Credit facility\'s next instalment/interest falls due, a red reminder banner — naming the facility, account number and days overdue — appears on every screen in the app, not just the Dashboard, until a Drawal/Repayment is actually posted against it.'],
    ['Monthly Statements — Monthly Member Statements (Printable Record, Print All, WhatsApp/Email)','Monthly Member Statements (Records → Statements) is a printable monthly SHG record. Pick a Financial Year and Month (default: the previous completed month) and the app builds, strictly as at that month-end, each member\'s Savings statement, a separate section for every loan (principal and interest kept apart, with instalments due, arrears and next due date), the month\'s transactions, and the member\'s position at month-end. A Consolidated Monthly Statement for the whole SHG adds savings and loan summaries, CIF / Revolving Fund / Bank Term Loan / Cash Credit shown separately, Receipts & Payments, accounting control checks and a signature block for President, Secretary and Treasurer. Print All Members prints the cover, the consolidated statement, every member on a new A4 page, and a control summary — after first running validation (you may view errors or print anyway). WhatsApp/Email carry only a short summary. Statement History records Generated, Printed, Shared and Sent separately; only Mark as Sent marks sent. Nothing is entered twice and no figure is calculated separately from the books, so a closed month can be reproduced later even after new transactions are entered.'],
    ['Complete Sample Data','Backup & Restore offers a deterministic, fully-filled 15-member "Complete Sample Data" set (separate from the randomised "Demo Data") for training and demonstration. Download it as a JSON file and bring it into another copy of this app anytime via Import / Upload Additional Data (Merge).'],
    ['Average Group Corpus = (Opening + Closing) ÷ 2','Wherever Average Group Corpus feeds a calculation — NABARD Grading\'s Velocity of Lending and the Panchsutra Inter-loaning score — it is the true (Opening Corpus + Closing Corpus) ÷ 2 for the exact period selected, reconstructed from the ledger as it actually stood on those dates, not an approximation from today\'s live corpus.'],
    ['Ask AI — Find Every Difference/Mismatch','Ask AI can be asked in plain language to find every difference or mismatch across the SHG\'s data in one go (Trial Balance, meeting cash-counted-vs-entered differences, critical Data Quality issues) — see Ask AI in the AI SHG Manager.']
  ];
  html += featureItems.map(([t,d])=>`<div class="card"><h3>${esc(t)}</h3><p style="margin:0;color:var(--muted);font-size:13.5px">${esc(d)}</p></div>`).join('');
  return html;
}
function viewHelp(){
  let html = `<div class="section-title"><h2>Help & Training</h2></div>`;
  const items = [
    ['Cash Book / Bank Book','Chronological record of every cash/bank receipt and payment, with a running balance. Every transaction posted anywhere in the app (Meetings, Savings, Loans, CIF, Expenses) appears here automatically.'],
    ['General Ledger','Shows all debit/credit movements and the running balance for one account at a time — e.g. Member Savings, Interest Income.'],
    ['Trial Balance','Lists every account with its closing debit or credit balance. Total debits must equal total credits; if not, the app flags it under Data Quality.'],
    ['Example — Savings Collected in Cash','Debit: Cash in Hand. Credit: Member Savings. Cash increases; the SHG owes more to the member.'],
    ['Example — Loan Disbursed','Debit: Member Loans Outstanding. Credit: Cash/Bank. An asset (amount owed by the member) is created; cash or bank reduces.'],
    ['Example — Loan Repayment (Principal + Interest)','Debit: Cash/Bank for the full amount received. Credit: Member Loans Outstanding for the principal portion. Credit: Interest Income for the interest portion.'],
    ['Example — Cash Deposited into Bank','Debit: Bank. Credit: Cash. Record this as a Journal Voucher under Transactions.'],
    ['Example — CIF Received','Debit: Bank. Credit: CIF (liability — repayable to VO/CLF/NRLM).'],
    ['Example — Meeting Expense','Debit: the relevant Expense account. Credit: Cash/Bank.'],
    ['Bringing in an Existing SHG (Bulk Data Import)', migrationHelpTextEN()],
    ['Common Mistakes','Entering the same collection twice from both the Meeting screen and a separate Savings entry; forgetting to select the correct loan when recording a repayment; posting into a closed period without reopening it first.']
  ];
  html += items.map(([t,d])=>`<div class="card"><h3>${esc(t)}</h3><p style="margin:0;color:var(--muted);font-size:13.5px">${esc(d)}</p></div>`).join('');
  html += viewHelpFeatures();
  html += `<div class="card"><h3>About This Application</h3><p style="color:var(--muted);font-size:13.5px">This is a self-contained, offline-first SHG records, accounting and grading tool. It runs entirely in the browser and stores data only on this device (browser local storage) — nothing is sent anywhere. Use Backup & Restore regularly, and after any browser data clearing, restore from your last backup. It does not connect to any official LokOS/DAY-NRLM system; it prepares validated, correctly formatted data for submission through whatever mechanism your SRLM/DAY-NRLM officially authorises.</p><p style="color:var(--muted);font-size:13.5px;margin-top:8px"><b>Developed by Anil Sharma</b>, Former General Manager, Central Bank of India.</p></div>`;
  return html;
}

/* ============================================================ AI SHG MANAGER
   An advisory-only layer. It NEVER posts, edits, deletes or auto-approves any accounting
   record, loan term, grade or LokOS export — it only reads the app's own existing central
   functions (accountBalance, memberDueInfos, runDataQuality, generateTrialBalance,
   computeGrading, monthClosingChecklist, calculateCorpus, incomeExpenditure) and explains
   what they already say. Any action a user takes on an AI suggestion still goes through the
   app's normal screens and validation — AI Suggestion → User Review → User Confirmation →
   Existing Validation Engine → Post/Save. Runs fully offline/local by default; an optional
   API key (Settings) is for a future external AI connection only and is never required.
   Bilingual: every AI-generated sentence is built through aiT(english, hindi) and follows the
   app's existing EN/हिं toggle (DB.settings.language) — the same one used for the rest of the UI. */
function aiT(en, hi, pa){ const l=DB.settings.language; return l==='hi' ? hi : ((l==='pa' && pa) ? pa : en); }
function aiOverdueLoanRows(asOfDate){
  asOfDate = asOfDate || todayStr();
  const rows = [];
  DB.loans.filter(l=>l.status!=='Closed').forEach(loan=>{
    const infos = memberDueInfos(loan.memberId, asOfDate);
    const info = infos.find(i=>i.loan.id===loan.id);
    if(info && info.totalDue>0.5){
      const mem = DB.members.find(m=>m.id===loan.memberId);
      rows.push(Object.assign({loan, member:mem, memberName: mem?mem.name:aiT('(unknown member)','(अज्ञात सदस्य)')}, info));
    }
  });
  return rows.sort((a,b)=>b.totalDue-a.totalDue);
}
function aiContext(){
  const ym = monthKey(todayStr());
  const dq = runDataQuality();
  const tb = generateTrialBalance();
  const grading = computeGrading(ym);
  const corpus = calculateCorpus();
  const ie = incomeExpenditure(fyStart(), todayStr());
  const overdue = aiOverdueLoanRows();
  const active = activeMembers();
  return {
    asOf: todayStr(), ym,
    shgName: DB.profile.name || aiT('This SHG','यह एसएचजी'),
    cash: accountBalance('CASH'), bank: accountBalance('BANK'), upi: accountBalance('UPI'),
    activeMemberCount: active.length, totalMemberCount: DB.members.length,
    totalSavings: active.reduce((s,m)=>s+memberSavingsBalance(m.id),0),
    activeLoans: DB.loans.filter(l=>l.status!=='Closed'),
    totalLoanOutstanding: DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0),
    overdue, overdueTotal: Math.round(overdue.reduce((s,r)=>s+r.totalDue,0)*100)/100,
    cifOutstanding: cifOutstanding(),
    dq, dqRed: dq.filter(i=>i.sev==='red').length, dqAmber: dq.filter(i=>i.sev==='amber').length,
    tb, grading, corpus, ie
  };
}
function aiHealthCards(){
  const c = aiContext();
  const dataHealth = c.dqRed>0?'red':(c.dqAmber>0?'amber':'green');
  const accountingHealth = c.tb.diff===0 ? 'green' : 'red';
  const loanHealth = c.overdue.length===0 ? 'green' : (c.overdue.length<=3?'amber':'red');
  const checklist = monthClosingChecklist(c.ym);
  const criticalFails = checklist.filter(x=>!x.ok && !x.warnOnly).length;
  const monthEndStatus = criticalFails>0 ? aiT('Not Ready','तैयार नहीं') : (checklist.some(x=>!x.ok)?aiT('Attention Required','ध्यान आवश्यक'):aiT('Ready','तैयार'));
  const gradingStatus = c.grading.gradePending ? aiT('Pending — data correction required','लंबित — डेटा सुधार आवश्यक') : ((c.grading.grade||'—')+' ('+c.grading.overall.toFixed(0)+'%)');
  const lokosReadiness = c.dqRed>0 ? aiT('Upload Not Permitted','अपलोड की अनुमति नहीं') : (c.dqAmber>0?aiT('Correction Recommended','सुधार की सलाह'):aiT('Ready for Upload','अपलोड के लिए तैयार'));
  const alerts = [];
  if(c.cash<0) alerts.push(aiT('Cash balance is negative — review recent cash entries.','नकद शेष ऋणात्मक है — हाल की नकद प्रविष्टियाँ जाँचें।'));
  if(c.bank<0) alerts.push(aiT('Bank balance is negative — review recent bank entries.','बैंक शेष ऋणात्मक है — हाल की बैंक प्रविष्टियाँ जाँचें।'));
  if(c.tb.diff!==0) alerts.push(aiT('Trial Balance does not match (difference '+rupee(Math.abs(c.tb.diff))+'). This should not normally occur — check Data Quality.','तलपट (Trial Balance) मेल नहीं खा रहा (अंतर '+rupee(Math.abs(c.tb.diff))+')। यह सामान्यतः नहीं होना चाहिए — डेटा गुणवत्ता जाँचें।'));
  if(c.overdue.length>0) alerts.push(aiT(c.overdue.length+' loan(s) have overdue dues totalling '+rupee(c.overdueTotal)+'. See Loan Recovery Assistant.', c.overdue.length+' ऋण(ों) पर कुल '+rupee(c.overdueTotal)+' बकाया है। ऋण वसूली सहायक देखें।'));
  if(c.dqRed>0) alerts.push(aiT(c.dqRed+' critical data-quality issue(s) need attention before this SHG can be graded or its data exported.', c.dqRed+' गंभीर डेटा-गुणवत्ता समस्याओं पर ध्यान देना आवश्यक है, तभी इस एसएचजी की ग्रेडिंग या डेटा निर्यात हो सकेगा।'));
  else if(c.dqAmber>0) alerts.push(aiT(c.dqAmber+' data-quality item(s) need attention (not critical).', c.dqAmber+' डेटा-गुणवत्ता मद(ों) पर ध्यान देना है (गंभीर नहीं)।'));
  return {c, dataHealth, accountingHealth, loanHealth, monthEndStatus, gradingStatus, lokosReadiness, alerts, checklist};
}
function aiDot(sev){ return `<span class="dot ${sev}"></span>`; }
function aiModuleBtn(route,labelEn,labelHi){ return `<button type="button" class="btn secondary small" style="margin:3px" onclick="go('${route}')">${aiT(labelEn,labelHi)}</button>`; }
function aiCard(title, bodyHtml){ return `<div class="card"><h3>${esc(title)}</h3>${bodyHtml}</div>`; }
function viewAIManager(){
  const h = aiHealthCards();
  let html = `<div class="section-title"><h2>🤖 ${aiT('AI SHG Manager','एआई एसएचजी प्रबंधक')}</h2></div>`;
  html += `<div class="msg info">${aiT('A read-only advisory layer. It reads and explains this SHG\'s own recorded data using the app\'s existing accounting, data-quality and grading engines — it never posts, edits, deletes or auto-approves any record. Every suggestion still needs your review and confirmation on the app\'s normal screens.','यह केवल-पठन सलाहकार परत है। यह ऐप के मौजूदा लेखांकन, डेटा-गुणवत्ता और ग्रेडिंग इंजनों का उपयोग करके इस एसएचजी के अपने दर्ज डेटा को पढ़ती और समझाती है — यह कभी भी किसी रिकॉर्ड को स्वयं पोस्ट, संपादित, हटाती या स्वतः स्वीकृत नहीं करती। हर सुझाव पर आपकी समीक्षा और पुष्टि ऐप की सामान्य स्क्रीनों पर ही आवश्यक है।')}</div>`;
  html += aiCard(aiT('SHG Health at a Glance','एक नज़र में एसएचजी स्वास्थ्य'), `<div class="grid cols4">
    ${stat(aiT('Data Quality','डेटा गुणवत्ता'), aiDot(h.dataHealth)+' '+(h.dataHealth==='green'?aiT('Ready','तैयार'):h.dataHealth==='amber'?aiT('Attention Required','ध्यान आवश्यक'):aiT('Error','त्रुटि')))}
    ${stat(aiT('Accounting','लेखांकन'), aiDot(h.accountingHealth)+' '+(h.accountingHealth==='green'?aiT('Balanced','संतुलित'):aiT('Mismatch','बेमेल')))}
    ${stat(aiT('Loans','ऋण'), aiDot(h.loanHealth)+' '+h.c.overdue.length+' '+aiT('overdue','बकाया'))}
    ${stat(aiT('Month-End Status','माह-अंत स्थिति'), h.monthEndStatus)}
    ${stat(aiT('Grading (this month)','ग्रेडिंग (इस माह)'), h.gradingStatus)}
    ${stat(aiT('LokOS Readiness','लोकओएस तैयारी'), h.lokosReadiness)}
  </div>`);
  html += h.alerts.length
    ? aiCard(aiT('AI Alerts','एआई अलर्ट'), h.alerts.map(a=>`<div class="msg amber" style="margin-bottom:6px">${esc(a)}</div>`).join(''))
    : `<div class="msg ok">${aiT('No AI alerts right now — everything checked looks normal.','अभी कोई एआई अलर्ट नहीं — जाँची गई हर चीज़ सामान्य दिख रही है।')}</div>`;
  html += aiCard(aiT('AI Modules','एआई मॉड्यूल'), `<div class="row" style="flex-wrap:wrap">
    ${aiModuleBtn('aiask','💬 Ask AI','💬 एआई से पूछें')}${aiModuleBtn('aidaily','📅 Daily Review','📅 दैनिक समीक्षा')}${aiModuleBtn('aidq','🔍 Data Quality Auditor','🔍 डेटा गुणवत्ता ऑडिटर')}
    ${aiModuleBtn('airecovery','💰 Loan Recovery Assistant','💰 ऋण वसूली सहायक')}${aiModuleBtn('aimonthend','🔒 Month-End Accountant','🔒 माह-अंत लेखाकार')}${aiModuleBtn('aigrading','★ Grading Assistant','★ ग्रेडिंग सहायक')}
    ${aiModuleBtn('aibusiness','📈 SHG Business Adviser','📈 एसएचजी व्यवसाय सलाहकार')}${aiModuleBtn('aireports','📝 Report Writer','📝 रिपोर्ट लेखक')}${aiModuleBtn('aitraining','🎓 Training Assistant','🎓 प्रशिक्षण सहायक')}
  </div>`);
  return html;
}

/* ---------------- Ask AI (natural-language interface over the app's own data) ---------------- */
function aiRenderResponse(r){
  let html = `<div style="margin-bottom:16px">`;
  if(r.note) html += `<div class="msg amber" style="margin-bottom:8px;font-size:13px">${esc(r.note)}</div>`;
  html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('ANSWER','उत्तर')}</div><div style="font-size:14px;margin-bottom:8px">${esc(r.answer)}${r.source==='external'?' '+badge(aiT('External AI','बाहरी एआई'),'grey'):''}</div>`;
  if(r.figures && r.figures.length) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('FIGURES','आँकड़े')}</div><ul style="margin:4px 0 8px 18px;font-size:13.5px">${r.figures.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`;
  if(r.evidence && r.evidence.length) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('EVIDENCE','प्रमाण')}</div><ul style="margin:4px 0 8px 18px;font-size:13.5px;color:var(--muted)">${r.evidence.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`;
  if(r.observation) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('OBSERVATION','अवलोकन')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(r.observation)}</div>`;
  if(r.action) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('RECOMMENDED ACTION','अनुशंसित कार्रवाई')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(r.action)}</div>`;
  html += `<div style="font-size:11.5px;color:var(--muted)">${aiT('Data status','डेटा स्थिति')}: ${esc(r.confidence||aiT('Calculation-based, from this app\'s own stored records','गणना-आधारित, इस ऐप के अपने संग्रहीत रिकॉर्ड से'))} · ${aiT('as on','दिनांक')} ${fmtDate(todayStr())}</div>`;
  html += `</div>`;
  return html;
}
function aiAsk(qRaw){
  const q = (qRaw||'').toLowerCase().trim();
  const c = aiContext();
  const base = {confidence:aiT('Data verified — calculated from this app\'s own stored records','डेटा सत्यापित — इस ऐप के अपने संग्रहीत रिकॉर्ड से गणना की गई')};
  if(!q) return Object.assign({answer:aiT('Please type a question.','कृपया एक प्रश्न लिखें।')}, base, {confidence:'—'});
  const has = (...words)=>words.some(w=>q.includes(w));
  if(has('not saved','entry rejected','entry was rejected','fix button','difference guard','integrity','प्रविष्टि सेव नहीं','ठीक करें बटन','ਐਂਟਰੀ ਸੇਵ ਨਹੀਂ')) return Object.assign({}, base, {
    answer: aiT('After every entry the app checks that the books still agree: the Trial Balance, the total of all member savings / member loans / CIF against the sum of the individual accounts, and that every entry is linked to its member, loan or CIF. If a NEW entry would create a difference it is NOT saved — nothing changes in your books — and a pop-up shows the reason in plain words. If a difference is already in your data (for example after a restore or import) a pop-up shows the reason with a Fix button, such as \'Fix: reverse entry V-00787\'. The Fix is an audit-trailed reversal, never a deletion, and the books are re-checked straight after. A bank statement balance that does not match the books shows a Fix button that opens Bank Reconciliation. Authorised excess repayments (with a reason) are still allowed and shown only as a warning.','हर प्रविष्टि के बाद ऐप जाँचता है कि बहियाँ मेल खाती हैं: ट्रायल बैलेंस, सभी सदस्यों की बचत / ऋण / सीआईएफ का कुल अलग-अलग खातों के जोड़ से, और हर प्रविष्टि अपने सदस्य, ऋण या सीआईएफ से जुड़ी है। यदि कोई नई प्रविष्टि अंतर पैदा करे तो वह सेव नहीं होती — बहियों में कुछ नहीं बदलता — और पॉप-अप सरल शब्दों में कारण बताता है। यदि अंतर पहले से डेटा में है (जैसे रीस्टोर या इम्पोर्ट के बाद) तो पॉप-अप कारण के साथ \'ठीक करें\' बटन दिखाता है, जैसे \'Fix: reverse entry V-00787\'। यह सुधार ऑडिट में दर्ज रिवर्सल है, डिलीट नहीं, और तुरंत बहियाँ दोबारा जाँची जाती हैं। बैंक विवरण का शेष बहियों से न मिले तो बटन बैंक मिलान खोलता है। कारण सहित अधिकृत अतिरिक्त वापसी अब भी मान्य है और केवल चेतावनी दिखती है।','ਹਰ ਐਂਟਰੀ ਮਗਰੋਂ ਐਪ ਜਾਂਚਦੀ ਹੈ ਕਿ ਬਹੀਆਂ ਮੇਲ ਖਾਂਦੀਆਂ ਹਨ: ਟ੍ਰਾਇਲ ਬੈਲੈਂਸ, ਸਾਰੇ ਮੈਂਬਰਾਂ ਦੀ ਬੱਚਤ / ਕਰਜ਼ਾ / ਸੀ.ਆਈ.ਐਫ਼. ਦਾ ਕੁੱਲ ਵੱਖਰੇ ਖਾਤਿਆਂ ਦੇ ਜੋੜ ਨਾਲ, ਅਤੇ ਹਰ ਐਂਟਰੀ ਆਪਣੇ ਮੈਂਬਰ, ਕਰਜ਼ੇ ਜਾਂ ਸੀ.ਆਈ.ਐਫ਼. ਨਾਲ ਜੁੜੀ ਹੈ। ਜੇ ਕੋਈ ਨਵੀਂ ਐਂਟਰੀ ਫ਼ਰਕ ਪਾਵੇ ਤਾਂ ਉਹ ਸੇਵ ਨਹੀਂ ਹੁੰਦੀ — ਬਹੀਆਂ ਵਿੱਚ ਕੁਝ ਨਹੀਂ ਬਦਲਦਾ — ਅਤੇ ਪੌਪ-ਅੱਪ ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ ਕਾਰਨ ਦੱਸਦਾ ਹੈ। ਜੇ ਫ਼ਰਕ ਪਹਿਲਾਂ ਤੋਂ ਡਾਟੇ ਵਿੱਚ ਹੈ (ਜਿਵੇਂ ਰੀਸਟੋਰ ਜਾਂ ਇੰਪੋਰਟ ਮਗਰੋਂ) ਤਾਂ ਪੌਪ-ਅੱਪ ਕਾਰਨ ਸਮੇਤ \'ਠੀਕ ਕਰੋ\' ਬਟਨ ਦਿਖਾਉਂਦਾ ਹੈ। ਇਹ ਸੁਧਾਰ ਆਡਿਟ ਵਿੱਚ ਦਰਜ ਰਿਵਰਸਲ ਹੈ, ਮਿਟਾਉਣਾ ਨਹੀਂ, ਅਤੇ ਤੁਰੰਤ ਬਹੀਆਂ ਦੁਬਾਰਾ ਜਾਂਚੀਆਂ ਜਾਂਦੀਆਂ ਹਨ। ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਦਾ ਬਕਾਇਆ ਬਹੀਆਂ ਨਾਲ ਨਾ ਮਿਲੇ ਤਾਂ ਬਟਨ ਬੈਂਕ ਮਿਲਾਨ ਖੋਲ੍ਹਦਾ ਹੈ। ਕਾਰਨ ਸਮੇਤ ਅਧਿਕਾਰਤ ਵਾਧੂ ਵਾਪਸੀ ਹੁਣ ਵੀ ਮਨਜ਼ੂਰ ਹੈ ਅਤੇ ਸਿਰਫ਼ ਚੇਤਾਵਨੀ ਦਿਖਦੀ ਹੈ।'),
    figures: aiT(['No figure is calculated here — this explains how the safeguard works.'],['यहाँ कोई आँकड़ा गणना नहीं हुआ — यह सुरक्षा व्यवस्था की व्याख्या है।'],['ਇੱਥੇ ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਹੋਇਆ — ਇਹ ਸੁਰੱਖਿਆ ਪ੍ਰਬੰਧ ਦੀ ਵਿਆਖਿਆ ਹੈ।']),
    evidence:[aiT('From this app\'s Difference Guard (Help & Training → Features at a Glance)','इस ऐप के अंतर-सुरक्षा (Help & Training → Features at a Glance) से','ਇਸ ਐਪ ਦੀ ਫ਼ਰਕ-ਸੁਰੱਖਿਆ ਤੋਂ')],
    action: aiT('Open Data Quality Check to see every difference with its Fix.','हर अंतर और उसका सुधार देखने के लिए डेटा गुणवत्ता जाँच खोलें।','ਹਰ ਫ਼ਰਕ ਅਤੇ ਉਸਦਾ ਸੁਧਾਰ ਵੇਖਣ ਲਈ ਡਾਟਾ ਗੁਣਵੱਤਾ ਜਾਂਚ ਖੋਲ੍ਹੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਕੀਤਾ ਗਿਆ')
  });
  if(has('video','tutorial','how to use','how to fill','what to fill','hint','suggestion','punjabi','पंजाबी','वीडियो','ਵੀਡੀਓ','ਪੰਜਾਬੀ')) return Object.assign({}, base, {
    answer: aiT('Video Tutorials (left menu, or the card at the top of the Dashboard) has 9+ lessons in English, Hindi and Punjabi. Press \'Play video guide\' for an animated, narrated walkthrough with its own language buttons — it works offline. Your own recorded videos (YouTube, Google Drive or .mp4 links) can be added per lesson and language. Under every form field a grey tip shows what to fill with an example, and an orange warning appears at once if the value looks wrong (mobile not 10 digits, IFSC wrong, very large amount, interest rate above 36%, future date). Use the EN / हिं / ਪੰ buttons at the top to change the whole app\'s language. Hindi and Punjabi narration needs a Hindi/Punjabi voice installed on the phone; otherwise the written steps are shown.','वीडियो ट्यूटोरियल (बाएँ मेनू में, या डैशबोर्ड के ऊपर के कार्ड में) में अंग्रेज़ी, हिन्दी और पंजाबी में 9+ पाठ हैं। \'वीडियो गाइड चलाएँ\' दबाएँ — भाषा के बटनों सहित एनिमेटेड, आवाज़ वाला निर्देश, बिना इंटरनेट चलता है। अपने रिकॉर्ड किए वीडियो (यूट्यूब, गूगल ड्राइव, .mp4 लिंक) हर पाठ और भाषा के लिए जोड़ सकते हैं। हर खाने के नीचे भूरा सुझाव बताता है क्या भरना है (उदाहरण सहित), और मान गलत लगे तो नारंगी चेतावनी तुरंत दिखती है (मोबाइल 10 अंक नहीं, आईएफ़एससी गलत, बहुत बड़ी राशि, ब्याज 36% से अधिक, भविष्य की तारीख)। पूरे ऐप की भाषा बदलने के लिए ऊपर EN / हिं / ਪੰ बटन दबाएँ। हिन्दी/पंजाबी आवाज़ के लिए फ़ोन में वह आवाज़ इंस्टॉल होनी चाहिए, नहीं तो लिखित चरण दिखते हैं।','ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ (ਖੱਬੇ ਮੇਨੂ ਵਿੱਚ, ਜਾਂ ਡੈਸ਼ਬੋਰਡ ਦੇ ਉੱਪਰਲੇ ਕਾਰਡ ਵਿੱਚ) ਵਿੱਚ ਅੰਗਰੇਜ਼ੀ, ਹਿੰਦੀ ਅਤੇ ਪੰਜਾਬੀ ਵਿੱਚ 9+ ਪਾਠ ਹਨ। \'ਵੀਡੀਓ ਗਾਈਡ ਚਲਾਓ\' ਦਬਾਓ — ਭਾਸ਼ਾ ਬਟਨਾਂ ਸਮੇਤ ਐਨੀਮੇਟਡ, ਆਵਾਜ਼ ਵਾਲੀ ਗਾਈਡ, ਬਿਨਾਂ ਇੰਟਰਨੈੱਟ ਚੱਲਦੀ ਹੈ। ਆਪਣੇ ਰਿਕਾਰਡ ਕੀਤੇ ਵੀਡੀਓ (ਯੂਟਿਊਬ, ਗੂਗਲ ਡਰਾਈਵ, .mp4 ਲਿੰਕ) ਹਰ ਪਾਠ ਅਤੇ ਭਾਸ਼ਾ ਲਈ ਜੋੜ ਸਕਦੇ ਹੋ। ਹਰ ਖਾਨੇ ਹੇਠਾਂ ਸਲੇਟੀ ਸੁਝਾਅ ਦੱਸਦਾ ਹੈ ਕੀ ਭਰਨਾ ਹੈ (ਉਦਾਹਰਣ ਸਮੇਤ), ਅਤੇ ਮੁੱਲ ਗਲਤ ਲੱਗੇ ਤਾਂ ਸੰਤਰੀ ਚੇਤਾਵਨੀ ਤੁਰੰਤ ਦਿਖਦੀ ਹੈ। ਪੂਰੀ ਐਪ ਦੀ ਭਾਸ਼ਾ ਬਦਲਣ ਲਈ ਉੱਪਰ EN / ਹਿੰ / ਪੰ ਬਟਨ ਦਬਾਓ। ਹਿੰਦੀ/ਪੰਜਾਬੀ ਆਵਾਜ਼ ਲਈ ਫ਼ੋਨ ਵਿੱਚ ਉਹ ਆਵਾਜ਼ ਇੰਸਟਾਲ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ, ਨਹੀਂ ਤਾਂ ਲਿਖਤੀ ਕਦਮ ਦਿਖਦੇ ਹਨ।'),
    figures: aiT(['Lessons: set up profile, add members, import existing data, record a meeting, give a loan, CIF/RF, bank loan, month-end statements, backup, difference check.'],['पाठ: प्रोफ़ाइल, सदस्य, मौजूदा डेटा, बैठक, ऋण, सीआईएफ/आरएफ, बैंक ऋण, माह-अंत विवरण, बैकअप, अंतर जाँच।'],['ਪਾਠ: ਪ੍ਰੋਫ਼ਾਈਲ, ਮੈਂਬਰ, ਮੌਜੂਦਾ ਡਾਟਾ, ਮੀਟਿੰਗ, ਕਰਜ਼ਾ, ਸੀ.ਆਈ.ਐਫ਼./ਆਰ.ਐਫ਼., ਬੈਂਕ ਕਰਜ਼ਾ, ਮਹੀਨਾ-ਅੰਤ ਵਿਵਰਣ, ਬੈਕਅੱਪ, ਫ਼ਰਕ ਜਾਂਚ।']),
    evidence:[aiT('From this app\'s Video Tutorials page','इस ऐप के वीडियो ट्यूटोरियल पृष्ठ से','ਇਸ ਐਪ ਦੇ ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ ਪੰਨੇ ਤੋਂ')],
    action: aiT('Open Video Tutorials.','वीडियो ट्यूटोरियल खोलें।','ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ ਖੋਲ੍ਹੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਕੀਤਾ ਗਿਆ')
  });
  if(has('loan health','traffic light','who is late','passbook','whatsapp','voice entry','speak the meeting','bank package','bank ready','photo proof','practice mode','compare groups','year in review','smart tools','reminder')) return Object.assign({}, base, {
    answer: aiT('Smart Tools (left menu): Loan Health (green / amber / red), WhatsApp Passbook (a picture for each member), Speak the Meeting (say names and amounts, check, then post), Bank-Ready Package (one printable page), Photo Proof & Logo, Compare Groups, Year in Review. Practice Mode on the Dashboard lets you try everything without saving.','स्मार्ट टूल्स (बायाँ मेनू): ऋण की सेहत (हरा/पीला/लाल), व्हाट्सऐप पासबुक (हर सदस्य की तस्वीर), बोलकर बैठक भरें (नाम और राशि बोलें, जाँचें, फिर दर्ज करें), बैंक के लिए फ़ाइल, फ़ोटो प्रमाण व लोगो, समूहों की तुलना, साल की झलक। डैशबोर्ड पर अभ्यास मोड में बिना सेव किए सब आज़माएँ।','ਸਮਾਰਟ ਟੂਲਸ (ਖੱਬਾ ਮੇਨੂ): ਕਰਜ਼ੇ ਦੀ ਸਿਹਤ (ਹਰਾ/ਪੀਲਾ/ਲਾਲ), ਵਟਸਐਪ ਪਾਸਬੁੱਕ (ਹਰ ਮੈਂਬਰ ਦੀ ਤਸਵੀਰ), ਬੋਲ ਕੇ ਮੀਟਿੰਗ ਭਰੋ (ਨਾਮ ਅਤੇ ਰਕਮ ਬੋਲੋ, ਜਾਂਚੋ, ਫਿਰ ਦਰਜ ਕਰੋ), ਬੈਂਕ ਲਈ ਫ਼ਾਈਲ, ਫ਼ੋਟੋ ਪ੍ਰਮਾਣ ਅਤੇ ਲੋਗੋ, ਸਮੂਹਾਂ ਦੀ ਤੁਲਨਾ, ਸਾਲ ਦੀ ਝਲਕ। ਡੈਸ਼ਬੋਰਡ ਤੇ ਅਭਿਆਸ ਮੋਡ ਵਿੱਚ ਬਿਨਾਂ ਸੇਵ ਕੀਤੇ ਸਭ ਅਜ਼ਮਾਓ।'),
    figures: aiT(['No figures are calculated here.'],['यहाँ कोई आँकड़ा नहीं निकाला गया।'],['ਇੱਥੇ ਕੋਈ ਅੰਕੜਾ ਨਹੀਂ ਕੱਢਿਆ ਗਿਆ।']),
    evidence:[aiT('From this app\'s Smart Tools screens','इस ऐप के स्मार्ट टूल्स पृष्ठों से','ਇਸ ਐਪ ਦੇ ਸਮਾਰਟ ਟੂਲਸ ਪੰਨਿਆਂ ਤੋਂ')],
    action: aiT('Open Smart Tools in the left menu.','बाएँ मेनू में स्मार्ट टूल्स खोलें।','ਖੱਬੇ ਮੇਨੂ ਵਿੱਚ ਸਮਾਰਟ ਟੂਲਸ ਖੋਲ੍ਹੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा नहीं निकाला गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਨਹੀਂ ਕੱਢਿਆ ਗਿਆ')
  });
  if(has('daily entries','daily entry','upload entries','excel entries','date wise','datewise','upload savings','upload repayment','upload expenses','transaction upload','दैनिक प्रविष्टि','ਰੋਜ਼ਾਨਾ ਐਂਟਰੀ')) return Object.assign({}, base, {
    answer: aiT('Daily Entries Upload (left menu → System) lets you enter a whole period\'s savings, withdrawals, loans given, repayments (principal and interest), fines, expenses, bank deposits, bank interest, donations, CIF received / CIF repayments and Revolving Fund received from ONE Excel sheet. Download the sheet, fill one row per entry (date like 05-10-2026, entry type, member name exactly as in the Members list, amount, Cash/Bank), save it as CSV and choose it. The app first CHECKS every row and lists each problem with its row number — nothing is saved until all rows are correct and you press Post. Then it posts date by date through the normal accounting engine (cash-in before cash-out each day, a withdrawal can never exceed the member\'s balance, a repayment can never exceed the loan balance, cash can never go negative) and can create a meeting record for each date. Cash Book, Bank Book, Ledger, Trial Balance, passbooks, Registers, Grading and Monthly Statements build themselves. The same file cannot be posted twice by mistake. Members must already be in the app; opening balances and old loans go through Bulk Data Import. Bank loans to the SHG (TL/CC) are entered on their own screen.','दैनिक प्रविष्टि अपलोड (बाएँ मेनू → System) से पूरे समय की बचत, निकासी, दिए गए ऋण, वापसी (मूलधन व ब्याज), जुर्माना, खर्च, बैंक जमा, बैंक ब्याज, दान, सीआईएफ प्राप्ति/वापसी और रिवॉल्विंग फंड एक ही एक्सेल शीट से दर्ज होते हैं। शीट डाउनलोड करें, हर प्रविष्टि की एक पंक्ति भरें (तारीख 05-10-2026, प्रविष्टि प्रकार, सदस्य का नाम सूची जैसा ही, राशि, नकद/बैंक), CSV में सेव करें और चुनें। ऐप पहले हर पंक्ति जाँचता है और पंक्ति संख्या के साथ गलती बताता है — सब सही होने और \'Post\' दबाने तक कुछ सेव नहीं होता। फिर तारीख-दर-तारीख सामान्य लेखा इंजन से पोस्ट होता है (हर दिन पहले नकद-आमद फिर नकद-खर्च; निकासी सदस्य के शेष से ज़्यादा नहीं; वापसी ऋण शेष से ज़्यादा नहीं; नकद ऋणात्मक नहीं) और हर तारीख का बैठक रिकॉर्ड भी बन सकता है। नकद बही, बैंक बही, खाता बही, ट्रायल बैलेंस, पासबुक, रजिस्टर, ग्रेडिंग और मासिक विवरण अपने-आप बन जाते हैं। वही फ़ाइल गलती से दो बार पोस्ट नहीं होती। सदस्य पहले से ऐप में होने चाहिए; शुरुआती शेष और पुराने ऋण Bulk Data Import से आते हैं।','ਰੋਜ਼ਾਨਾ ਐਂਟਰੀ ਅੱਪਲੋਡ (ਖੱਬਾ ਮੇਨੂ → System) ਨਾਲ ਪੂਰੇ ਸਮੇਂ ਦੀ ਬੱਚਤ, ਨਿਕਾਸੀ, ਦਿੱਤੇ ਕਰਜ਼ੇ, ਵਾਪਸੀ (ਮੂਲ ਤੇ ਵਿਆਜ), ਜੁਰਮਾਨਾ, ਖਰਚਾ, ਬੈਂਕ ਜਮ੍ਹਾਂ, ਬੈਂਕ ਵਿਆਜ, ਦਾਨ, ਸੀ.ਆਈ.ਐਫ਼. ਪ੍ਰਾਪਤੀ/ਵਾਪਸੀ ਤੇ ਘੁੰਮਦਾ ਫੰਡ ਇੱਕੋ ਐਕਸਲ ਸ਼ੀਟ ਤੋਂ ਦਰਜ ਹੁੰਦੇ ਹਨ। ਸ਼ੀਟ ਡਾਊਨਲੋਡ ਕਰੋ, ਹਰ ਐਂਟਰੀ ਦੀ ਇੱਕ ਕਤਾਰ ਭਰੋ (ਮਿਤੀ 05-10-2026, ਐਂਟਰੀ ਦੀ ਕਿਸਮ, ਮੈਂਬਰ ਦਾ ਨਾਮ ਸੂਚੀ ਵਾਂਗ, ਰਕਮ, ਨਕਦ/ਬੈਂਕ), CSV ਵਿੱਚ ਸੇਵ ਕਰੋ ਤੇ ਚੁਣੋ। ਐਪ ਪਹਿਲਾਂ ਹਰ ਕਤਾਰ ਜਾਂਚਦੀ ਹੈ ਤੇ ਕਤਾਰ ਨੰਬਰ ਸਮੇਤ ਗਲਤੀ ਦੱਸਦੀ ਹੈ — ਸਭ ਸਹੀ ਹੋਣ ਤੇ \'Post\' ਦਬਾਉਣ ਤੱਕ ਕੁਝ ਸੇਵ ਨਹੀਂ ਹੁੰਦਾ। ਫਿਰ ਮਿਤੀ-ਦਰ-ਮਿਤੀ ਆਮ ਲੇਖਾ ਇੰਜਣ ਰਾਹੀਂ ਪੋਸਟ ਹੁੰਦਾ ਹੈ ਅਤੇ ਹਰ ਮਿਤੀ ਦਾ ਮੀਟਿੰਗ ਰਿਕਾਰਡ ਵੀ ਬਣ ਸਕਦਾ ਹੈ। ਨਕਦ ਬਹੀ, ਬੈਂਕ ਬਹੀ, ਖਾਤਾ ਬਹੀ, ਟ੍ਰਾਇਲ ਬੈਲੈਂਸ, ਪਾਸਬੁੱਕ, ਰਜਿਸਟਰ, ਗ੍ਰੇਡਿੰਗ ਤੇ ਮਾਸਿਕ ਵਿਵਰਣ ਆਪਣੇ-ਆਪ ਬਣ ਜਾਂਦੇ ਹਨ। ਇੱਕੋ ਫ਼ਾਈਲ ਗਲਤੀ ਨਾਲ ਦੋ ਵਾਰ ਪੋਸਟ ਨਹੀਂ ਹੁੰਦੀ।'),
    figures: aiT(['Entry types: Savings, Withdrawal, Loan Given, Repayment, Fine, Expense, Bank Deposit, Bank Withdrawal, Bank Interest, Donation, Other Income, CIF Received, CIF Repayment, RF Received, Attendance.'],['प्रविष्टि प्रकार: बचत, निकासी, ऋण दिया, वापसी, जुर्माना, खर्च, बैंक जमा, बैंक से निकासी, बैंक ब्याज, दान, अन्य आय, उपस्थिति।'],['ਐਂਟਰੀ ਦੀਆਂ ਕਿਸਮਾਂ: ਬੱਚਤ, ਨਿਕਾਸੀ, ਕਰਜ਼ਾ ਦਿੱਤਾ, ਵਾਪਸੀ, ਜੁਰਮਾਨਾ, ਖਰਚਾ, ਬੈਂਕ ਜਮ੍ਹਾਂ, ਬੈਂਕ ਤੋਂ ਨਿਕਾਸੀ, ਬੈਂਕ ਵਿਆਜ, ਦਾਨ, ਹੋਰ ਆਮਦਨ, ਹਾਜ਼ਰੀ।']),
    evidence:[aiT('From this app\'s Daily Entries Upload screen','इस ऐप के Daily Entries Upload पृष्ठ से','ਇਸ ਐਪ ਦੇ Daily Entries Upload ਪੰਨੇ ਤੋਂ')],
    action: aiT('Open Daily Entries Upload and download the Excel sheet.','Daily Entries Upload खोलें और एक्सेल शीट डाउनलोड करें।','Daily Entries Upload ਖੋਲ੍ਹੋ ਅਤੇ ਐਕਸਲ ਸ਼ੀਟ ਡਾਊਨਲੋਡ ਕਰੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਕੀਤਾ ਗਿਆ')
  });
  if(has('monthly statement','monthly member statement','consolidated monthly','print all members','print statement','मासिक विवरण','समेकित')) return Object.assign({}, base, {
    answer: aiT('Monthly Member Statements (left menu → Statements) is the printable monthly record. Choose the Financial Year and Month, click Generate Monthly Statements, then View/Print each member or use Print All Members.','मासिक सदस्य विवरण (बाएँ मेनू → Statements) मुद्रण योग्य मासिक अभिलेख है। वित्तीय वर्ष और माह चुनें, Generate Monthly Statements दबाएँ, फिर हर सदस्य को देखें/प्रिंट करें या Print All Members उपयोग करें।'),
    figures: aiT(['Figures are read strictly as at the month-end from the books — never today\'s balances.','Each member: savings, every loan (principal and interest separate), transactions, month-end position.','Consolidated statement: savings and loan summary, CIF/RF/Bank loans shown separately, Receipts & Payments, control checks, signatures.','Print All runs validation first; History records Generated / Printed / Shared / Sent separately.'],['आँकड़े माह-अंत की स्थिति के अनुसार बही से पढ़े जाते हैं — आज के शेष से कभी नहीं।','प्रत्येक सदस्य: बचत, हर ऋण (मूलधन और ब्याज अलग), लेन-देन, माह-अंत स्थिति।','समेकित विवरण: बचत एवं ऋण सारांश, सीआईएफ/आरएफ/बैंक ऋण अलग, प्राप्ति-भुगतान, नियंत्रण जाँच, हस्ताक्षर।','Print All पहले जाँच चलाता है; इतिहास में Generated / Printed / Shared / Sent अलग दर्ज होते हैं।']),
    evidence:[aiT('From this app\'s Monthly Member Statements instructions','इस ऐप के मासिक सदस्य विवरण निर्देशों से')],
    action: aiT('Open Monthly Member Statements.','मासिक सदस्य विवरण खोलें।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया')});
  if(has('upload','import','migrate','migration','existing data','existing shg','already running','already in existence','old records','old data','excel','csv','template','अपलोड','आयात','मौजूदा डेटा','पुराना डेटा','पुराने रिकॉर्ड','एक्सेल') && has('data','shg','group','member','loan','saving','template','excel','csv','file','upload','डेटा','समूह','सदस्य','ऋण','बचत','फ़ाइल','अपलोड')) return Object.assign({}, base, {
    answer: aiT('To bring in an SHG that is already running, open Bulk Data Import (📥) in the left menu, download the templates (one Excel file or four CSVs) and follow these steps in order:','पहले से चल रहे एसएचजी का डेटा लाने के लिए बाएँ मेनू में Bulk Data Import (📥) खोलें, टेम्पलेट (एक Excel फ़ाइल या चार CSV) डाउनलोड करें और इन चरणों को क्रम से करें:'),
    figures: aiT(MIGRATION_STEPS_EN, MIGRATION_STEPS_HI),
    evidence:[aiT('From this app\'s own Bulk Data Import instructions (menu 📥 Bulk Data Import)','इस ऐप के अपने Bulk Data Import निर्देशों से (मेनू 📥 Bulk Data Import)')],
    action: aiT('Open Bulk Data Import and click "Download all templates".','Bulk Data Import खोलें और "Download all templates" दबाएँ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया')});

  if(has('cash','नकद','कैश') && !has('bank','बैंक')) return Object.assign({}, base, {
    answer: aiT(`${c.shgName} currently has ${rupee(c.cash)} in cash.`, `${c.shgName} के पास वर्तमान में ${rupee(c.cash)} नकद है।`),
    figures:[aiT('Cash in hand: ','हाथ में नकद: ')+rupee(c.cash)],
    evidence:[aiT('From the Cash Book (accountBalance("CASH")) as on ','कैश बुक से (accountBalance("CASH")) दिनांक ')+fmtDate(c.asOf)]});
  if(has('bank balance','money in bank','बैंक बैलेंस','बैंक शेष') || (has('bank','बैंक') && has('balance','how much','money','शेष','कितना'))) return Object.assign({}, base, {
    answer: aiT(`${c.shgName} currently has ${rupee(c.bank)} in the bank.`, `${c.shgName} के पास वर्तमान में बैंक में ${rupee(c.bank)} है।`),
    figures:[aiT('Bank balance: ','बैंक शेष: ')+rupee(c.bank)],
    evidence:[aiT('From the Bank Book (accountBalance("BANK")) as on ','बैंक बुक से (accountBalance("BANK")) दिनांक ')+fmtDate(c.asOf)]});
  if(has('upi')) return Object.assign({}, base, {
    answer: aiT(`The UPI account balance is ${rupee(c.upi)}. UPI collections/payments are posted directly into the Bank account in this app, so this figure is normally zero unless a legacy UPI balance exists.`, `यूपीआई खाते का शेष ${rupee(c.upi)} है। इस ऐप में यूपीआई संग्रह/भुगतान सीधे बैंक खाते में पोस्ट होते हैं, इसलिए यह आँकड़ा सामान्यतः शून्य रहता है, जब तक कोई पुराना यूपीआई शेष न हो।`),
    figures:[aiT('UPI balance: ','यूपीआई शेष: ')+rupee(c.upi)]});
  if((has('overdue','who has outstanding','outstanding loan','बकाया','अतिदेय') ) && has('loan','instalment','installment','repayment','due','ऋण','किस्त')) {
    if(!c.overdue.length) return Object.assign({}, base, {answer:aiT('No member currently has an overdue loan instalment.','फिलहाल किसी भी सदस्य की ऋण किस्त बकाया नहीं है।'), figures:[aiT('Overdue loans: 0','बकाया ऋण: 0')]});
    const top = c.overdue.slice(0,10);
    return Object.assign({}, base, {
      answer: aiT(`${c.overdue.length} loan(s) have an overdue amount, totalling ${rupee(c.overdueTotal)}.`, `${c.overdue.length} ऋण(ों) पर बकाया राशि है, कुल ${rupee(c.overdueTotal)}।`),
      figures: top.map(r=>r.memberName+' — '+aiT('Loan','ऋण')+' '+r.loan.id+': '+rupee(r.totalDue)+' '+aiT('due (Principal','बकाया (मूलधन')+' '+rupee(r.totalPrincipalDue)+' + '+aiT('Interest','ब्याज')+' '+rupee(r.totalInterestDue)+')'),
      evidence:[aiT('Calculated loan-wise via memberDueInfos(), the same function used in the Meeting module and Loan Register','memberDueInfos() के माध्यम से ऋण-वार गणना की गई — वही फ़ंक्शन जो मीटिंग मॉड्यूल और ऋण रजिस्टर में उपयोग होता है')],
      observation: c.overdue.length>top.length ? aiT('Showing the top 10 of '+c.overdue.length+' — see Loan Recovery Assistant for the full list.', 'कुल '+c.overdue.length+' में से शीर्ष 10 दिखाए गए — पूरी सूची के लिए ऋण वसूली सहायक देखें।') : undefined,
      action: aiT('Open the Loan Recovery Assistant for follow-up suggestions for each member.','प्रत्येक सदस्य के लिए अनुवर्ती सुझावों हेतु ऋण वसूली सहायक खोलें।')});
  }
  if(has('total loan','loan outstanding','कुल ऋण','ऋण बकाया') || (has('loan','ऋण') && has('shg','total','current','कुल','वर्तमान'))) return Object.assign({}, base, {
    answer: aiT(`Total outstanding on active member loans is ${rupee(c.totalLoanOutstanding)} across ${c.activeLoans.length} active loan(s).`, `सक्रिय सदस्य ऋणों पर कुल बकाया ${rupee(c.totalLoanOutstanding)} है, ${c.activeLoans.length} सक्रिय ऋण(ों) में।`),
    figures:[aiT('Total loan outstanding: ','कुल ऋण बकाया: ')+rupee(c.totalLoanOutstanding), aiT('Active loans: ','सक्रिय ऋण: ')+c.activeLoans.length],
    evidence:[aiT('Sum of loanOutstanding(loanId).principal over every non-closed loan','हर सक्रिय (बंद न हुए) ऋण पर loanOutstanding(loanId).principal का योग')]});
  if(has('savings','बचत') && has('total','how much','कुल','कितनी')) return Object.assign({}, base, {
    answer: aiT(`Total member savings held by the SHG is ${rupee(c.totalSavings)} across ${c.activeMemberCount} active member(s).`, `एसएचजी के पास कुल सदस्य बचत ${rupee(c.totalSavings)} है, ${c.activeMemberCount} सक्रिय सदस्य(ओं) में।`),
    figures:[aiT('Total savings: ','कुल बचत: ')+rupee(c.totalSavings), aiT('Active members: ','सक्रिय सदस्य: ')+c.activeMemberCount],
    evidence:[aiT('Sum of memberSavingsBalance(id) for every active member','हर सक्रिय सदस्य के लिए memberSavingsBalance(id) का योग')]});
  if(has('income','आय') && has('month','this month','माह','इस माह')) {
    const from = c.ym+'-01', to = todayStr();
    const mIe = incomeExpenditure(from, to);
    return Object.assign({}, base, {answer: aiT(`Income recorded so far this month (${c.ym}) is ${rupee(mIe.income)}, against expenditure of ${rupee(mIe.expenditure)}.`, `इस माह (${c.ym}) अब तक दर्ज आय ${rupee(mIe.income)} है, जबकि व्यय ${rupee(mIe.expenditure)} है।`),
      figures:[aiT('Income (month): ','आय (माह): ')+rupee(mIe.income), aiT('Expenditure (month): ','व्यय (माह): ')+rupee(mIe.expenditure), aiT('Surplus/(Deficit): ','अधिशेष/(घाटा): ')+rupee(mIe.surplus)],
      evidence:[aiT('From incomeExpenditure(), the same function behind Financial Statements','incomeExpenditure() से, जो वित्तीय विवरण के पीछे भी वही फ़ंक्शन है')]});
  }
  if(has('meeting','collection','counted','मीटिंग','संग्रह','गिनती') && has('difference','mismatch','not match','not tally','discrepancy','अंतर','बेमेल','फर्क')) {
    const withDiff = DB.meetings.filter(mt=>mt.actualReceived!=null).map(mt=>{
      const entryTotal = Math.round((mt.totals.savings+mt.totals.principal+mt.totals.interest+mt.totals.fines)*100)/100;
      const diff = Math.round((mt.actualReceived-entryTotal)*100)/100;
      return {mt, entryTotal, diff};
    }).filter(x=>x.diff!==0).sort((a,b)=>b.mt.date<a.mt.date?-1:1);
    if(!withDiff.length) return Object.assign({}, base, {answer: aiT('No meeting shows a difference between cash actually counted and what was entered — every meeting with a counted amount reconciles exactly.','किसी भी मीटिंग में गिने गए नकद और दर्ज प्रविष्टियों के बीच कोई अंतर नहीं है — गिनती वाली हर मीटिंग पूरी तरह मेल खाती है।')});
    const top = withDiff.slice(0,10);
    return Object.assign({}, base, {
      answer: aiT(`${withDiff.length} meeting(s) show a counted-vs-entries difference, totalling ${rupee(top.reduce((s,x)=>s+Math.abs(x.diff),0))} on the meetings shown below.`, `${withDiff.length} मीटिंग(ओं) में गिनती और प्रविष्टियों के बीच अंतर है।`),
      figures: top.map(x=>fmtDate(x.mt.date)+' — Entries total '+rupee(x.entryTotal)+', Counted '+rupee(x.mt.actualReceived)+', Difference '+rupee(x.diff)+' ('+x.mt.id+')'),
      evidence:[aiT('Computed as Meeting.actualReceived − (savings+principal+interest+fines), the same reconciliation shown when the meeting was posted','मीटिंग पोस्ट करते समय दिखाई गई उसी सुलह गणना से — Meeting.actualReceived − (savings+principal+interest+fines)')],
      action: aiT('Open the meeting in Meetings → Details to see the entry-wise breakup and correct whichever entry caused the difference.','मीटिंग में गई गलत प्रविष्टि को ठीक करने के लिए मीटिंग्स → विवरण खोलें।')});
  }
  if(has('difference','mismatch','not match','not tally','discrepancy','अंतर','बेमेल','फर्क') && !has('trial balance','तलपट')) {
    const meetingDiffs = DB.meetings.filter(mt=>mt.actualReceived!=null).filter(mt=>{
      const entryTotal = mt.totals.savings+mt.totals.principal+mt.totals.interest+mt.totals.fines;
      return Math.round((mt.actualReceived-entryTotal)*100)/100 !== 0;
    }).length;
    const parts = [];
    if(c.tb.diff!==0) parts.push(aiT('Trial Balance is out by '+rupee(Math.abs(c.tb.diff)), 'तलपट में '+rupee(Math.abs(c.tb.diff))+' का अंतर है'));
    if(meetingDiffs>0) parts.push(aiT(meetingDiffs+' meeting(s) have a counted-vs-entries difference', meetingDiffs+' मीटिंग(ओं) में गिनती-प्रविष्टि अंतर है'));
    if(c.dqRed>0) parts.push(aiT(c.dqRed+' critical Data Quality issue(s) — several are exactly this kind of mismatch', c.dqRed+' गंभीर डेटा गुणवत्ता समस्याएँ'));
    if(!parts.length) return Object.assign({}, base, {answer: aiT('No difference or mismatch was found anywhere this app checks — Trial Balance is matched, every meeting with a counted amount reconciles, and Data Quality Check shows no critical issues.','इस ऐप द्वारा जाँची गई किसी भी जगह कोई अंतर/बेमेल नहीं मिला — तलपट मेल खाता है, गिनती वाली हर मीटिंग सुलझी हुई है, और डेटा गुणवत्ता जाँच में कोई गंभीर समस्या नहीं है।')});
    return Object.assign({}, base, {
      answer: aiT('Here is every difference/mismatch this app currently finds: '+parts.join('; ')+'.', 'इस ऐप को मिले सभी अंतर/बेमेल: '+parts.join('; ')+'।'),
      figures: c.dq.filter(i=>i.sev==='red').slice(0,10).map(i=>'['+i.sev.toUpperCase()+'] '+i.text+(i.fix?(' → '+i.fix):'')),
      evidence:[aiT('Cross-checked from generateTrialBalance(), each meeting\'s own actualReceived vs entries, and runDataQuality() — the same functions behind Trial Balance, Meetings and Data Quality Check','generateTrialBalance(), हर मीटिंग के actualReceived बनाम प्रविष्टियाँ, और runDataQuality() से क्रॉस-चेक किया गया')],
      action: aiT('Open Data Quality Check for the full list with a suggested fix for each item, or ask "why is the Trial Balance not matching" / "meeting collection difference" for more detail on either.','हर मद के लिए सुझाए गए सुधार सहित पूरी सूची हेतु डेटा गुणवत्ता जाँच खोलें।')});
  }
  if(has('trial balance','तलपट') && has('why','not match','mismatch','wrong','not matching','not balanced','क्यों','मेल नहीं','बेमेल')) return Object.assign({}, base, {
    answer: c.tb.diff===0 ? aiT('The Trial Balance is matched — Total Debit equals Total Credit.','तलपट (Trial Balance) मेल खा रहा है — कुल डेबिट, कुल क्रेडिट के बराबर है।') : aiT(`The Trial Balance does not match by ${rupee(Math.abs(c.tb.diff))}. This should never happen since every voucher enforces equal debit and credit at the time of posting.`, `तलपट (Trial Balance) ${rupee(Math.abs(c.tb.diff))} से मेल नहीं खा रहा। ऐसा कभी नहीं होना चाहिए, क्योंकि हर वाउचर पोस्ट करते समय डेबिट-क्रेडिट बराबर होना अनिवार्य है।`),
    figures:[aiT('Total Debit: ','कुल डेबिट: ')+rupee(c.tb.totalDr), aiT('Total Credit: ','कुल क्रेडिट: ')+rupee(c.tb.totalCr), aiT('Difference: ','अंतर: ')+rupee(c.tb.diff)],
    observation: c.tb.diff!==0 ? aiT('A mismatch usually points to a corrupted backup restore or a manually edited data file rather than normal data entry.','बेमेल आमतौर पर खराब बैकअप पुनर्स्थापना या मैन्युअल रूप से संपादित डेटा फ़ाइल की ओर इशारा करता है, सामान्य डेटा प्रविष्टि की ओर नहीं।') : undefined,
    action: c.tb.diff!==0 ? aiT('Open Data Quality Check for the specific record(s) involved, or restore your last known-good backup.','संबंधित रिकॉर्ड(ों) के लिए डेटा गुणवत्ता जाँच खोलें, या अपना अंतिम सही बैकअप पुनर्स्थापित करें।') : undefined});
  if(has('transactions above','बड़े लेनदेन') || (has('transaction','लेनदेन') && has('10,000','10000','above','large','से अधिक'))) {
    const big = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.amount>10000).sort((a,b)=>b.amount-a.amount).slice(0,15);
    return Object.assign({}, base, {answer: big.length? aiT(big.length+' transaction(s) above ₹10,000 found.', '₹10,000 से अधिक के '+big.length+' लेनदेन मिले।') : aiT('No transaction above ₹10,000 was found.','₹10,000 से अधिक का कोई लेनदेन नहीं मिला।'),
      figures: big.map(t=>fmtDate(t.date)+' — '+t.type+': '+rupee(t.amount)+' ('+t.voucherNo+')')});
  }
  if(has('not paid','have not paid','who has not paid','जमा नहीं','जिन्होंने जमा नहीं') && has('month','this month','माह','इस माह')) {
    const from = c.ym+'-01', to = todayStr();
    const paidIds = new Set(DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_SAVINGS').map(t=>t.memberId));
    const notPaid = activeMembers().filter(m=>!paidIds.has(m.id));
    return Object.assign({}, base, {answer: notPaid.length? aiT(notPaid.length+' active member(s) have not made a savings entry this month ('+c.ym+').', c.ym+' में '+notPaid.length+' सक्रिय सदस्य(ओं) ने अभी तक बचत प्रविष्टि नहीं की है।') : aiT('Every active member has made a savings entry this month.','हर सक्रिय सदस्य ने इस माह बचत प्रविष्टि कर दी है।'),
      figures: notPaid.map(m=>m.name)});
  }
  if(has('bank manager','summary for the bank','बैंक मैनेजर')) return Object.assign({}, base, {
    answer: aiT(`Here is a quick summary for a bank manager briefing: Members ${c.activeMemberCount}, Total Savings ${rupee(c.totalSavings)}, Loan Outstanding ${rupee(c.totalLoanOutstanding)}, Cash ${rupee(c.cash)}, Bank ${rupee(c.bank)}, CIF Outstanding ${rupee(c.cifOutstanding)}.`, `बैंक मैनेजर के लिए संक्षिप्त सारांश: सदस्य ${c.activeMemberCount}, कुल बचत ${rupee(c.totalSavings)}, ऋण बकाया ${rupee(c.totalLoanOutstanding)}, नकद ${rupee(c.cash)}, बैंक ${rupee(c.bank)}, सीआईएफ बकाया ${rupee(c.cifOutstanding)}।`),
    action: aiT('Use AI Report Writer → "Bank Manager Briefing" for a printable version.','मुद्रण योग्य संस्करण हेतु एआई रिपोर्ट लेखक → "बैंक मैनेजर ब्रीफिंग" का उपयोग करें।')});
  if(has('financial position','explain the financial','वित्तीय स्थिति')) return Object.assign({}, base, {
    answer: aiT(`${c.shgName} holds ${rupee(c.cash+c.bank)} in cash+bank, has lent out ${rupee(c.totalLoanOutstanding)} to members (against ${rupee(c.totalSavings)} in member savings), and carries ${rupee(c.cifOutstanding)} of outstanding CIF liability. Total Corpus (own funds) is ${rupee(c.corpus.total)}.`, `${c.shgName} के पास नकद+बैंक में ${rupee(c.cash+c.bank)} है, सदस्यों को ${rupee(c.totalLoanOutstanding)} ऋण दिया गया है (सदस्य बचत ${rupee(c.totalSavings)} की तुलना में), और ${rupee(c.cifOutstanding)} सीआईएफ देयता बकाया है। कुल कॉर्पस (अपनी निधि) ${rupee(c.corpus.total)} है।`),
    figures:[aiT('Cash+Bank: ','नकद+बैंक: ')+rupee(c.cash+c.bank), aiT('Loan Outstanding: ','ऋण बकाया: ')+rupee(c.totalLoanOutstanding), aiT('Savings: ','बचत: ')+rupee(c.totalSavings), aiT('CIF Outstanding: ','सीआईएफ बकाया: ')+rupee(c.cifOutstanding), aiT('Total Corpus: ','कुल कॉर्पस: ')+rupee(c.corpus.total)],
    evidence:[aiT('calculateCorpus() cross-checked by two independent formulas — see the Corpus screen','calculateCorpus() दो स्वतंत्र सूत्रों से क्रॉस-चेक किया गया — कॉर्पस स्क्रीन देखें')]});
  if(has('what data is missing','what is missing','data missing','डेटा गायब','क्या डेटा कमी')) {
    if(!c.dq.length) return Object.assign({}, base, {answer:aiT('No missing or inconsistent data was found by the Data Quality engine.','डेटा गुणवत्ता इंजन को कोई गायब या असंगत डेटा नहीं मिला।')});
    return Object.assign({}, base, {answer:aiT(c.dq.length+' data item(s) need attention ('+c.dqRed+' critical, '+c.dqAmber+' warning).', c.dq.length+' डेटा मद(ों) पर ध्यान देना है ('+c.dqRed+' गंभीर, '+c.dqAmber+' चेतावनी)।'),
      figures:c.dq.slice(0,10).map(i=>'['+i.sev.toUpperCase()+'] '+i.text), action:aiT('Open Data Quality Auditor for the full list with suggested corrections.','सुझाए गए सुधारों सहित पूरी सूची के लिए डेटा गुणवत्ता ऑडिटर खोलें।')});
  }
  if(has('graded this month','can this shg be graded','ready for grading','ग्रेड','ग्रेडिंग')) return Object.assign({}, base, {
    answer: c.grading.gradePending ? aiT('Not yet — grading is Pending because critical data-quality issues exist. Resolve them first.','अभी नहीं — गंभीर डेटा-गुणवत्ता समस्याओं के कारण ग्रेडिंग लंबित है। पहले उन्हें ठीक करें।') : aiT(`Yes. This month's calculated grade is ${c.grading.grade} (${c.grading.overall.toFixed(1)}%).`, `हाँ। इस माह की गणना की गई ग्रेड ${c.grading.grade} (${c.grading.overall.toFixed(1)}%) है।`),
    figures:[aiT('Critical data-quality issues: ','गंभीर डेटा-गुणवत्ता समस्याएँ: ')+c.dqRed],
    action: aiT('See the Grading Assistant for the indicator-wise breakdown.','संकेतक-वार विवरण के लिए ग्रेडिंग सहायक देखें।')});
  if(has('panchsutra','five pillar','five pillars','पंचसूत्र')) {
    const ps = computePanchsutraRange(c.ym, 6);
    const periodLabel = ps.months.length>1 ? (monthLabel(ps.fromYm)+' – '+monthLabel(ps.toYm)) : monthLabel(ps.toYm);
    return Object.assign({}, base, {
      answer: aiT(`Averaged over the last ${ps.months.length} month(s) (${periodLabel}), this SHG's overall Panchsutra score is ${ps.overall.toFixed(1)}%.`, `पिछले ${ps.months.length} माह(ों) (${periodLabel}) के औसत में, इस एसएचजी का समग्र पंचसूत्र स्कोर ${ps.overall.toFixed(1)}% है।`),
      figures: ps.sutras.map(s=>s.label+': '+s.value.toFixed(1)+'%'),
      evidence:[aiT('From computePanchsutraRange() — the same rolling last-6-months view shown on the Dashboard. For one specific month instead, use the picker on the SHG Grading screen.','computePanchsutraRange() से — डैशबोर्ड पर दिखाई गई वही पिछले 6 माह की चलंत (rolling) गणना। किसी एक विशेष माह के लिए एसएचजी ग्रेडिंग स्क्रीन पर दिया गया चयनकर्ता उपयोग करें।')],
      action: aiT('Open the Dashboard for the chart, or SHG Grading → "Panchsutra — Specific Month" for a single month.','चार्ट के लिए डैशबोर्ड खोलें, या किसी एक माह के लिए एसएचजी ग्रेडिंग → "पंचसूत्र — विशिष्ट माह" खोलें।')});
  }
  if((has('register','registers','book','books','रजिस्टर','बही') ) && has('which','what','list','available','कौन','कौन से','सूची')) return Object.assign({}, base, {
    answer: aiT('This app auto-prepares all 15 standard DAY-NRLM SHG Books/Registers from your own entries: Members Register, Minutes Book, Savings Register, Internal Loan Register, Loan Repayment Register, Cash Book, Bank Book, General Ledger, Member-wise Ledger, Stock/Asset Register, Receipts & Payments Account, Income & Expenditure Account, Trial Balance, Balance Sheet, and Loan/CIF Register — plus the additional Meeting, Attendance, Interest and Pass Book registers. Every one can be viewed, printed or shared.', 'यह ऐप आपकी अपनी प्रविष्टियों से सभी 15 मानक DAY-NRLM एसएचजी बहियाँ/रजिस्टर स्वतः तैयार करता है — सदस्य रजिस्टर, कार्यवृत्त पुस्तिका, बचत रजिस्टर, आंतरिक ऋण रजिस्टर, ऋण वापसी रजिस्टर, कैश बुक, बैंक बुक, जनरल लेजर, सदस्य-वार लेजर, स्टॉक/परिसंपत्ति रजिस्टर, प्राप्ति एवं भुगतान खाता, आय एवं व्यय खाता, तलपट, तुलन पत्र, और ऋण/सीआईएफ रजिस्टर — साथ ही अतिरिक्त मीटिंग, उपस्थिति, ब्याज और पास बुक रजिस्टर। हर एक को देखा, मुद्रित या साझा किया जा सकता है।'),
    action: aiT('Open Registers (Printable) from the left menu — each one has View, Share and Print buttons.','बाईं मेनू से रजिस्टर (मुद्रण योग्य) खोलें — हर एक में देखें, साझा करें और मुद्रित करें बटन हैं।')});
  if(has('due','overdue','pending') && has('cc','cash credit','term loan','bank loan','tl','बैंक ऋण')) {
    const dueList = bankLoanDueReminders();
    if(!dueList.length) return Object.assign({}, base, {answer: aiT('No Bank Loan/CC instalment or interest is currently due.','फिलहाल कोई बैंक ऋण/सीसी किस्त या ब्याज देय नहीं है।')});
    return Object.assign({}, base, {
      answer: aiT(`${dueList.length} Bank Loan/CC facility(ies) currently have an instalment or interest due.`, `${dueList.length} बैंक ऋण/सीसी सुविधा(ओं) पर वर्तमान में किस्त या ब्याज देय है।`),
      figures: dueList.map(d=>(d.loan.type==='TL'?'Term Loan ':'Cash Credit ')+d.loan.id+' (A/c '+(d.loan.loanAccountNo||'—')+') — '+(d.overdueDays>0?(d.overdueDays+' day(s) overdue'):'due today')+', was due '+fmtDate(d.loan.nextDueDate)),
      evidence:[aiT('From bankLoanDueReminders() — the same banner shown on every screen until the deposit/repayment is posted.','bankLoanDueReminders() से — हर स्क्रीन पर दिखाई गई वही चेतावनी, जब तक जमा/वापसी पोस्ट न हो।')],
      action: aiT('Open Bank Loan to SHG to record the deposit/repayment.','जमा/वापसी दर्ज करने हेतु बैंक ऋण से एसएचजी खोलें।')});
  }
  return Object.assign({}, base, {
    answer: aiT('I don\'t have a ready answer for that yet using this app\'s current rules. Try asking about cash, bank, savings, loan outstanding, overdue members, income/expenditure, Trial Balance, grading, Panchsutra, registers, or Bank Loan/CC due dates — or open the relevant screen from the left menu.','इस ऐप के मौजूदा नियमों के साथ मेरे पास इसका तैयार उत्तर नहीं है। नकद, बैंक, बचत, ऋण बकाया, बकाया सदस्यों, आय/व्यय, तलपट, ग्रेडिंग, पंचसूत्र, रजिस्टर, या बैंक ऋण/सीसी देय तिथि के बारे में पूछकर देखें — या बाईं मेनू से संबंधित स्क्रीन खोलें।'),
    confidence:'—'});
}
function viewAIAsk(){
  let html = `<div class="section-title"><h2>💬 ${aiT('Ask AI','एआई से पूछें')}</h2></div>`;
  html += `<div class="msg info">${aiT('Ask a plain-language question about this SHG\'s own recorded data. Answers are calculated only from this app\'s stored records and functions — nothing is invented.','इस एसएचजी के अपने दर्ज डेटा के बारे में सरल भाषा में प्रश्न पूछें। उत्तर केवल इस ऐप के संग्रहीत रिकॉर्ड और फ़ंक्शनों से गणना किए जाते हैं — कुछ भी गढ़ा नहीं जाता।')}</div>`;
  html += `<div class="card"><form onsubmit="return aiAskSubmit(event)">
    <div class="row"><div class="field" style="flex:3"><input name="q" id="aiAskInput" placeholder="${aiT('e.g. Who has overdue loans?','जैसे: किसका ऋण बकाया है?')}" autocomplete="off"></div>
    <button class="btn" type="submit">${aiT('Ask','पूछें')}</button>${aiVoiceButtonsHTML()}</div>
  </form></div>`;
  if(AI_CHAT.length){
    html += `<div class="card"><h3>${aiT('Conversation','बातचीत')}</h3>`;
    AI_CHAT.slice().reverse().forEach(c=>{
      html += `<div style="margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--line)"><div style="font-weight:600;color:var(--navy-2);font-size:13px">${aiT('You asked','आपने पूछा')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(c.q)}</div>${aiRenderResponse(c.r)}</div>`;
    });
    html += `</div>`;
  }
  const quick = [
    ['How much cash does the SHG have?','एसएचजी के पास कितना नकद है?'],
    ['Who has outstanding loans?','किसका ऋण बकाया है?'],
    ['Which members have overdue instalments?','किन सदस्यों की किस्तें बकाया हैं?'],
    ['What was the income this month?','इस माह की आय कितनी थी?'],
    ['What is the total savings?','कुल बचत कितनी है?'],
    ['Why is the Trial Balance not matching?','तलपट मेल क्यों नहीं खा रहा?'],
    ['Are there any differences or mismatches in my data?','मेरे डेटा में कोई अंतर या बेमेल है?'],
    ['Which members have not paid this month?','इस माह किन सदस्यों ने जमा नहीं किया?'],
    ['Explain the financial position of this SHG.','इस एसएचजी की वित्तीय स्थिति समझाएँ।'],
    ['What data is missing?','कौन सा डेटा गायब है?'],
    ['Can this SHG be graded this month?','क्या इस एसएचजी की इस माह ग्रेडिंग हो सकती है?'],
    ['What is our Panchsutra score?','हमारा पंचसूत्र स्कोर क्या है?'],
    ['Is any Bank Loan/CC instalment due?','क्या कोई बैंक ऋण/सीसी किस्त देय है?']
  ];
  html += aiCard(aiT('Try asking…','यह पूछ कर देखें…'), `<div class="row" style="flex-wrap:wrap">${quick.map(([en,hi])=>`<button type="button" class="btn small secondary" style="margin:3px" onclick="aiAskQuick('${esc(en).replace(/'/g,"\\'")}')">${esc(aiT(en,hi))}</button>`).join('')}</div>`);
  return html;
}
function aiAskSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('aiAskInput');
  const q = inp.value;
  if(!q.trim()) return false;
  aiAskProcess(q);
  setTimeout(()=>{ const el=document.getElementById('aiAskInput'); if(el) el.focus(); },0);
  return false;
}
function aiAskQuick(q){ aiAskProcess(q); }
// Global "Ask AI" entry point — a floating button visible on every screen (not just the Help
// Assistant), so a question can be asked without first navigating away from whatever screen is
// open. It reuses the exact same aiAskProcess()/aiAsk() engine as the full Ask AI screen (Local
// AI answers immediately from the app's own data; External AI, if configured, enriches it after
// consent) — this is only a shortcut to that same answer, never a second/different AI path.
function openAiQuickAsk(){ openModal(aiQuickAskModalHTML()); setTimeout(()=>{ const el=document.getElementById('aiQuickAskInput'); if(el) el.focus(); },0); }
function aiQuickAskModalHTML(){
  const last = AI_CHAT.length ? AI_CHAT[AI_CHAT.length-1] : null;
  const quick = [
    ['How much cash does the SHG have?','एसएचजी के पास कितना नकद है?'],
    ['Who has outstanding loans?','किसका ऋण बकाया है?'],
    ['What is the total savings?','कुल बचत कितनी है?'],
    ['Can this SHG be graded this month?','क्या इस एसएचजी की इस माह ग्रेडिंग हो सकती है?']
  ];
  return `<button class="close" onclick="closeModal()">×</button><h3>💬 ${aiT('Ask AI','एआई से पूछें')}</h3>
    <p class="hint">${aiT('Ask a plain-language question about this SHG\'s own recorded data, from anywhere in the app.','ऐप में कहीं से भी, इस एसएचजी के अपने दर्ज डेटा के बारे में सरल भाषा में प्रश्न पूछें।')}</p>
    <form onsubmit="return aiQuickAskSubmit(event)">
      <div class="row"><div class="field" style="flex:3"><input name="q" id="aiQuickAskInput" placeholder="${aiT('e.g. Who has overdue loans?','जैसे: किसका ऋण बकाया है?')}" autocomplete="off"></div>
      <button class="btn" type="submit">${aiT('Ask','पूछें')}</button></div>
    </form>
    <div class="row" style="flex-wrap:wrap;margin-top:8px">${quick.map(([en,hi])=>`<button type="button" class="btn small secondary" style="margin:3px" onclick="aiQuickAskUse('${esc(en).replace(/'/g,"\\'")}')">${esc(aiT(en,hi))}</button>`).join('')}</div>
    ${last ? `<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--line)"><div style="font-weight:600;color:var(--navy-2);font-size:13px">${aiT('You asked','आपने पूछा')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(last.q)}</div>${aiRenderResponse(last.r)}</div>` : ''}
    <p class="hint" style="margin-top:8px">${aiT('For the full conversation history, open Help Assistant → Ask AI.','पूरी बातचीत के लिए, सहायता सहायक → एआई से पूछें खोलें।')}</p>`;
}
// Only refreshes the quick-ask modal's content if it is still the modal currently open — if the
// user closed it (or opened something else) before External AI responded, this is a no-op rather
// than popping the modal back up or clobbering whatever is open now.
function aiQuickAskRefresh(){ if(document.getElementById('aiQuickAskInput')!==null) openModal(aiQuickAskModalHTML()); }
function aiQuickAskSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('aiQuickAskInput');
  const q = inp ? inp.value : '';
  if(!q.trim()) return false;
  aiQuickAskProcess(q);
  return false;
}
function aiQuickAskUse(q){ aiQuickAskProcess(q); }
function aiQuickAskProcess(q){
  const entry = {q, r: aiAsk(q)};
  entry.r.source = 'local';
  AI_CHAT.push(entry);
  openModal(aiQuickAskModalHTML());
  if(aiExternalConfigured()){
    if(AI_EXTERNAL_CONSENTED) aiTryExternal(q, entry, aiQuickAskRefresh);
    else aiShowExternalConsent(()=>{ AI_EXTERNAL_CONSENTED = true; aiTryExternal(q, entry, aiQuickAskRefresh); });
  }
}
// Every question is answered from Local AI immediately (this never depends on a network call),
// so the app always has a real, data-verified answer on screen straight away. Only if External
// AI is selected AND fully configured does it then try to enrich that same entry with a richer
// natural-language phrasing — asking for one-time consent first, and silently keeping the Local
// answer (with a plain fallback notice) if the external call fails for any reason at all.
function aiAskProcess(q){
  const entry = {q, r: aiAsk(q)};
  entry.r.source = 'local';
  AI_CHAT.push(entry);
  ROUTE='aiask'; render();
  if(aiExternalConfigured()){
    // Once the user has consented earlier in this session, every later question should go
    // straight to External AI (still only ever enriching the Local answer already shown above) —
    // only the FIRST request of the session needs to pause for the one-time consent prompt.
    if(AI_EXTERNAL_CONSENTED) aiTryExternal(q, entry);
    else aiShowExternalConsent(()=>{ AI_EXTERNAL_CONSENTED = true; aiTryExternal(q, entry); });
  }
}
/* ---------------- External AI (strictly optional; Local AI above already answered every question) ---------------- */
// Deliberately excludes member names, mobile numbers, bank account numbers, addresses and any
// other identifying detail — only aggregate balances/counts/totals already computed by the
// app's own accounting engine are ever sent, and only when External AI is explicitly configured.
function aiMinimalContext(c){
  return {
    cash: c.cash, bank: c.bank, upi: c.upi,
    activeMemberCount: c.activeMemberCount, totalSavings: c.totalSavings,
    activeLoanCount: c.activeLoans.length, totalLoanOutstanding: c.totalLoanOutstanding,
    overdueLoanCount: c.overdue.length, overdueTotal: c.overdueTotal,
    cifOutstanding: c.cifOutstanding, trialBalanceDiff: c.tb.diff,
    dataQualityCritical: c.dqRed, dataQualityWarnings: c.dqAmber,
    gradingStatus: c.grading.gradePending ? 'Pending' : c.grading.grade
  };
}
function aiShowExternalConsent(onAccept){
  window.__aiConsentAccept = onAccept;
  openModal(`<button class="close" onclick="aiConsentRespond(false)">×</button><h3>${aiT('External AI — Consent Required','बाहरी एआई — सहमति आवश्यक')}</h3>
    <p>${aiT('External AI is optional. Selected SHG information may be sent to the chosen AI provider. Review and confirm before continuing.','बाहरी एआई वैकल्पिक है। चुनी गई एसएचजी जानकारी चयनित एआई प्रदाता को भेजी जा सकती है। जारी रखने से पहले समीक्षा करें और पुष्टि करें।')}</p>
    <p class="hint">${aiT('Only minimum, non-identifying figures (balances, counts, totals) are sent — never Aadhaar numbers, mobile numbers, bank account numbers, addresses or member names.','केवल न्यूनतम, गैर-पहचान वाले आँकड़े (शेष, गणना, कुल) भेजे जाते हैं — कभी भी आधार नंबर, मोबाइल नंबर, बैंक खाता नंबर, पते या सदस्य नाम नहीं।')}</p>
    <div class="row" style="margin-top:10px"><button class="btn" onclick="aiConsentRespond(true)">${aiT('I Understand, Continue','मैं समझता/समझती हूँ, जारी रखें')}</button><button class="btn secondary" onclick="aiConsentRespond(false)">${aiT('Cancel — Use Local AI','रद्द करें — लोकल एआई का उपयोग करें')}</button></div>`);
}
function aiConsentRespond(accepted){
  closeModal();
  const onAccept = window.__aiConsentAccept; window.__aiConsentAccept = null;
  if(accepted && onAccept) onAccept();
  else render();
}
// Generic REST hook: POSTs {prompt, context} with the configured API key as a Bearer token, and
// accepts a few common response shapes (a plain {answer}/{text} field, or an OpenAI-style
// choices[0] payload). Any failure — bad response, timeout, network error, malformed body —
// rejects, and the caller (aiTryExternal) always falls back to the Local answer already on
// screen; External AI can enrich a response but can never replace or block the Local one.
function callExternalAI(promptText, contextObj){
  const ctrl = (typeof AbortController!=='undefined') ? new AbortController() : null;
  const timeoutId = ctrl ? setTimeout(()=>ctrl.abort(), 15000) : null;
  return fetch(DB.settings.aiApiEndpoint, {
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+DB.settings.aiApiKey},
    body: JSON.stringify({prompt:promptText, context:contextObj}),
    signal: ctrl ? ctrl.signal : undefined
  }).then(res=>{
    if(timeoutId) clearTimeout(timeoutId);
    if(!res.ok) throw new Error('External AI provider returned HTTP '+res.status);
    return res.json();
  }).then(data=>{
    const text = data && (data.answer || data.text || (data.choices && data.choices[0] && (data.choices[0].message ? data.choices[0].message.content : data.choices[0].text)));
    if(!text) throw new Error('External AI provider returned an unexpected response.');
    return text;
  }).catch(e=>{
    if(timeoutId) clearTimeout(timeoutId);
    throw e;
  });
}
function aiTryExternal(q, entry, onDone){
  const done = onDone || render;
  const c = aiContext();
  callExternalAI(q, aiMinimalContext(c)).then(text=>{
    entry.r = Object.assign({}, entry.r, {answer:text, source:'external',
      confidence: aiT('AI interpretation — phrased by the configured External AI provider, using only the minimal aggregate figures above; the underlying figures still come only from this app\'s own accounting engine.','एआई व्याख्या — कॉन्फ़िगर किए गए बाहरी एआई प्रदाता द्वारा, केवल ऊपर दिए गए न्यूनतम समग्र आँकड़ों के आधार पर तैयार; मूल आँकड़े केवल इस ऐप के अपने लेखांकन इंजन से आते हैं।')});
    done();
  }).catch(e=>{
    entry.r = Object.assign({}, entry.r, {source:'local', note: aiT('External AI is unavailable. Continuing with Local AI.','बाहरी एआई उपलब्ध नहीं है। लोकल एआई से जारी है।')});
    done();
  });
}

/* ---------------- Voice Assistant (graceful fallback to text if unsupported) ---------------- */
function aiVoiceAvailable(){ return !!(typeof window!=='undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)); }
function aiSpeechSynthAvailable(){ return !!(typeof window!=='undefined' && window.speechSynthesis); }
function aiVoiceButtonsHTML(){
  if(!aiVoiceAvailable()) return '';
  return `<button type="button" class="btn secondary" title="${aiT('Speak your question','अपना प्रश्न बोलें')}" onclick="aiVoiceStart()">🎤</button>`;
}
function aiVoiceStart(){
  if(!aiVoiceAvailable()){ flash('info', aiT('Voice input is not supported in this browser. Please type your question instead.','इस ब्राउज़र में वॉइस इनपुट समर्थित नहीं है। कृपया अपना प्रश्न टाइप करें।')); render(); return; }
  try{
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = speechLang();
    rec.onresult = function(ev){
      const text = ev.results[0][0].transcript;
      const inp = document.getElementById('aiAskInput');
      if(inp) inp.value = text;
      const r = aiAsk(text);
      AI_CHAT.push({q:text, r});
      render();
      if(aiSpeechSynthAvailable()) aiSpeak(r.answer);
    };
    rec.onerror = function(){ flash('error', aiT('Could not capture voice input. Please type your question instead.','वॉइस इनपुट प्राप्त नहीं हो सका। कृपया अपना प्रश्न टाइप करें।')); render(); };
    rec.start();
  }catch(e){ flash('error', aiT('Voice input is unavailable right now. Please type your question instead.','वॉइस इनपुट फिलहाल उपलब्ध नहीं है। कृपया अपना प्रश्न टाइप करें।')); render(); }
}
function aiSpeak(text){
  if(!aiSpeechSynthAvailable() || !text) return;
  try{ const mu = makeUtterance(text, curLang()); let u; if(mu) u = mu.u; else { u = new SpeechSynthesisUtterance(text); u.lang = speechLang(); } window.speechSynthesis.speak(u); }catch(e){}
}

/* ---------------- AI Data Quality Auditor (narrates the existing runDataQuality() findings) ---------------- */
function aiSeverityLabel(sev){ return sev==='red' ? aiT('Critical','गंभीर') : aiT('Medium','मध्यम'); }
function viewAIDataQuality(){
  const issues = runDataQuality();
  let html = `<div class="section-title"><h2>🔍 ${aiT('AI Data Quality Auditor','एआई डेटा गुणवत्ता ऑडिटर')}</h2></div>`;
  html += `<div class="msg info">${aiT('This narrates the same checks used by Data Quality Check (left menu) in Problem → Evidence → Why it matters → Suggested correction format. It never silently corrects anything — you make every fix yourself on the relevant screen.','यह डेटा गुणवत्ता जाँच (बाईं मेनू) में उपयोग की गई उन्हीं जाँचों को समस्या → प्रमाण → महत्व → सुझाया गया सुधार प्रारूप में बताता है। यह चुपचाप कभी कुछ ठीक नहीं करता — हर सुधार आप स्वयं संबंधित स्क्रीन पर करते हैं।')}</div>`;
  if(!issues.length){ html += `<div class="msg ok">${aiT('No issues found — this SHG\'s records currently pass every automated check.','कोई समस्या नहीं मिली — इस एसएचजी के रिकॉर्ड फिलहाल हर स्वचालित जाँच में सही पाए गए हैं।')}</div>`; return html; }
  const bySev = {red:issues.filter(i=>i.sev==='red'), amber:issues.filter(i=>i.sev==='amber')};
  html += aiCard(aiT('Summary','सारांश'), `${bySev.red.length} ${aiT('Critical','गंभीर')}, ${bySev.amber.length} ${aiT('Medium/attention item(s).','मध्यम/ध्यान देने योग्य मद(ें)।')}`);
  ['red','amber'].forEach(sev=>{
    if(!bySev[sev].length) return;
    html += `<div class="card"><h3>${aiSeverityLabel(sev)}</h3>`;
    bySev[sev].forEach(i=>{
      html += `<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--line)">
        <div><b>${aiT('Problem','समस्या')}:</b> ${esc(i.text)}</div>
        <div class="hint"><b>${aiT('Evidence','प्रमाण')}:</b> ${aiT('Detected by the app\'s Data Quality engine from your stored records as on','ऐप के डेटा गुणवत्ता इंजन द्वारा आपके संग्रहीत रिकॉर्ड से दिनांक')} ${fmtDate(todayStr())}।</div>
        <div class="hint"><b>${aiT('Why it matters','यह क्यों महत्वपूर्ण है')}:</b> ${sev==='red' ? aiT('This can make Trial Balance, Grading or LokOS export unreliable until corrected.','जब तक ठीक न किया जाए, यह तलपट, ग्रेडिंग या लोकओएस निर्यात को अविश्वसनीय बना सकता है।') : aiT('This can reduce record quality and grading, though it is not urgent.','यह रिकॉर्ड की गुणवत्ता और ग्रेडिंग को कम कर सकता है, हालाँकि यह तत्काल नहीं है।')}</div>
        <div class="hint"><b>${aiT('Suggested action','सुझाई गई कार्रवाई')}:</b> ${aiT('Open the relevant screen (Members, Loans, Transactions, Profile, or Trial Balance) and correct the underlying record — the AI cannot make this change for you.','संबंधित स्क्रीन (सदस्य, ऋण, लेनदेन, प्रोफ़ाइल, या तलपट) खोलें और मूल रिकॉर्ड ठीक करें — एआई यह बदलाव आपके लिए नहीं कर सकता।')}</div>
      </div>`;
    });
    html += `</div>`;
  });
  return html;
}

/* ---------------- AI Daily Review ---------------- */
function viewAIDailyReview(){
  const c = aiContext();
  let html = `<div class="section-title"><h2>📅 ${aiT('AI Daily Review','एआई दैनिक समीक्षा')}</h2></div>`;
  html += `<div class="msg info">${aiT('A snapshot of today\'s position from this app\'s own ledgers. The colours below are advisory only and never change the official SHG Grading.','ऐप की अपनी बहियों से आज की स्थिति का सारांश। नीचे दिए गए रंग केवल सलाहकार हैं और आधिकारिक एसएचजी ग्रेडिंग को कभी नहीं बदलते।')}</div>`;
  const overall = c.dqRed>0 ? 'red' : (c.overdue.length>0 || c.dqAmber>0 ? 'amber' : 'green');
  html += `<div class="msg ${overall==='green'?'ok':(overall==='amber'?'amber':'err')}"><b>${overall==='green'?aiT('Green — Normal','हरा — सामान्य'):overall==='amber'?aiT('Amber — Attention Required','पीला — ध्यान आवश्यक'):aiT('Red — Immediate Action','लाल — तत्काल कार्रवाई')}</b></div>`;
  html += aiCard(aiT('Accounting','लेखांकन'), `<div class="grid cols4">
    ${stat(aiT('Cash Position','नकद स्थिति'), rupee(c.cash))}${stat(aiT('Bank Position','बैंक स्थिति'), rupee(c.bank))}${stat(aiT('UPI Position','यूपीआई स्थिति'), rupee(c.upi))}
    ${stat(aiT('Trial Balance','तलपट'), c.tb.diff===0?aiT('Matched','मेल खाया'):aiT('Mismatch ','बेमेल ')+rupee(Math.abs(c.tb.diff)), c.tb.diff!==0)}
  </div>`);
  const recentTxns = DB.transactions.filter(t=>!t.reversed && !t.reversalOf).slice(-10).reverse();
  html += aiCard(aiT('Recent Activity (last 10 postings)','हाल की गतिविधि (अंतिम 10 प्रविष्टियाँ)'), recentTxns.length ? tbl([aiT('Date','दिनांक'),aiT('Type','प्रकार'),aiT('Amount','राशि')], recentTxns.map(t=>[fmtDate(t.date), t.type, rightCell(rupee(t.amount))])) : `<p class="hint">${aiT('No transactions recorded yet.','अभी तक कोई लेनदेन दर्ज नहीं हुआ।')}</p>`);
  html += aiCard(aiT('Loans','ऋण'), `<div class="grid cols4">
    ${stat(aiT('Active Loans','सक्रिय ऋण'), c.activeLoans.length)}${stat(aiT('Total Outstanding','कुल बकाया'), rupee(c.totalLoanOutstanding))}
    ${stat(aiT('Overdue Loans','बकाया ऋण'), c.overdue.length, c.overdue.length>0)}${stat(aiT('Overdue Amount','बकाया राशि'), rupee(c.overdueTotal), c.overdueTotal>0)}
  </div>`);
  html += aiCard(aiT('Data Quality','डेटा गुणवत्ता'), `<div class="grid cols4">${stat(aiT('Critical','गंभीर'), c.dqRed, c.dqRed>0)}${stat(aiT('Attention','ध्यान'), c.dqAmber, c.dqAmber>0)}</div>`);
  return html;
}

/* ---------------- AI Loan Recovery Assistant ---------------- */
function aiRecoverySuggestion(row){
  const s = [];
  if(row.arrears>0.5) s.push(aiT('Discuss repayment difficulty with the member — arrears of '+rupee(row.arrears)+' have built up.','सदस्य से चुकौती की कठिनाई पर चर्चा करें — '+rupee(row.arrears)+' का बकाया जमा हो गया है।'));
  else s.push(aiT('Follow up on this instalment before it becomes arrears.','यह किस्त बकाया बनने से पहले अनुवर्ती कार्रवाई करें।'));
  s.push(aiT('Verify the repayment record with the member at the next meeting.','अगली बैठक में सदस्य के साथ चुकौती रिकॉर्ड सत्यापित करें।'));
  s.push(aiT('Follow up through the Vitta Sakhi / bookkeeper if the member cannot attend.','यदि सदस्य उपस्थित नहीं हो सकते तो वित्त सखी/बहीखाता प्रबंधक के माध्यम से अनुवर्ती कार्रवाई करें।'));
  return s;
}
function viewAILoanRecovery(){
  const rows = aiOverdueLoanRows();
  let html = `<div class="section-title"><h2>💰 ${aiT('AI Loan Recovery Assistant','एआई ऋण वसूली सहायक')}</h2></div>`;
  html += `<div class="msg info">${aiT('Suggestions only — the AI never contacts members, changes loan terms, waives interest, or alters accounting records. Every figure below comes from the same memberDueInfos() function used in the Meeting module.','केवल सुझाव — एआई कभी सदस्यों से संपर्क नहीं करता, ऋण शर्तें नहीं बदलता, ब्याज माफ नहीं करता, या लेखांकन रिकॉर्ड नहीं बदलता। नीचे हर आँकड़ा उसी memberDueInfos() फ़ंक्शन से आता है जो मीटिंग मॉड्यूल में उपयोग होता है।')}</div>`;
  if(!rows.length){ html += `<div class="msg ok">${aiT('No member currently has an overdue loan instalment.','फिलहाल किसी भी सदस्य की ऋण किस्त बकाया नहीं है।')}</div>`; return html; }
  html += aiCard(aiT('Overdue Loans','बकाया ऋण')+' ('+rows.length+', '+aiT('totalling','कुल')+' '+rupee(rows.reduce((s,r)=>s+r.totalDue,0))+')',
    tbl([aiT('Loan ID','ऋण आईडी'),aiT('Member','सदस्य'),aiT('Purpose','उद्देश्य'),aiT('Principal O/S','मूलधन बकाया'),aiT('Principal Due','मूलधन देय'),aiT('Interest Due','ब्याज देय'),aiT('Arrears','बकाया'),aiT('Total Due','कुल देय')],
      rows.map(r=>[r.loan.id, esc(r.memberName), esc(r.loan.purpose||''), rightCell(rupee(r.outstanding)), rightCell(rupee(r.totalPrincipalDue)), rightCell(rupee(r.totalInterestDue)), rightCell(rupee(r.arrears)), rightCell('<b>'+rupee(r.totalDue)+'</b>')])));
  html += `<div class="card"><h3>${aiT('Suggested Follow-up','सुझाई गई अनुवर्ती कार्रवाई')}</h3>`;
  rows.forEach(r=>{
    html += `<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--line)"><b>${esc(r.memberName)} — ${aiT('Loan','ऋण')} ${r.loan.id}</b> (${rupee(r.totalDue)} ${aiT('due','देय')})
      <ul style="margin:4px 0 0 18px;font-size:13.5px">${aiRecoverySuggestion(r).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`;
  });
  html += `</div>`;
  return html;
}

/* ---------------- AI Month-End Accountant ---------------- */
function viewAIMonthEnd(){
  const ym = monthKey(todayStr());
  const checklist = monthClosingChecklist(ym);
  const criticalFails = checklist.filter(x=>!x.ok && !x.warnOnly);
  const status = criticalFails.length>0 ? aiT('Not Ready','तैयार नहीं') : (checklist.some(x=>!x.ok) ? aiT('Attention Required','ध्यान आवश्यक') : aiT('Ready','तैयार'));
  let html = `<div class="section-title"><h2>🔒 ${aiT('AI Month-End Accountant','एआई माह-अंत लेखाकार')}</h2></div>`;
  html += `<div class="msg info">${aiT('This reviews the same checklist used by Month-End Closing (left menu) for','यह माह-अंत समापन (बाईं मेनू) में उपयोग की गई उसी जाँच-सूची की समीक्षा करता है, माह')} ${ym}। ${aiT('The AI never closes the month itself — use Month-End Closing to actually close it.','एआई कभी स्वयं माह बंद नहीं करता — वास्तव में माह बंद करने के लिए माह-अंत समापन का उपयोग करें।')}</div>`;
  html += `<div class="msg ${status===aiT('Ready','तैयार')?'ok':(status===aiT('Attention Required','ध्यान आवश्यक')?'amber':'err')}"><b>${aiT('MONTH-END STATUS','माह-अंत स्थिति')} — ${status}</b></div>`;
  html += aiCard(aiT('Checklist','जाँच-सूची'), tbl([aiT('Item','मद'),aiT('Status','स्थिति'),aiT('Detail','विवरण')], checklist.map(x=>[x.label, x.ok?badge(aiT('OK','ठीक'),'green'):badge(x.warnOnly?aiT('Note','टिप्पणी'):aiT('Issue','समस्या'), x.warnOnly?'amber':'red'), esc(x.detail)])));
  if(criticalFails.length) html += `<div class="msg amber">${aiT(criticalFails.length+' unresolved critical item(s) must be corrected (or an authorised override recorded) before closing.', criticalFails.length+' अनसुलझी गंभीर मद(ों) को बंद करने से पहले ठीक करना होगा (या अधिकृत ओवरराइड दर्ज करना होगा)।')}</div>`;
  html += `<div class="row"><button class="btn secondary" onclick="go('closing')">${aiT('Open Month-End Closing','माह-अंत समापन खोलें')}</button></div>`;
  return html;
}

/* ---------------- AI Grading Assistant ---------------- */
function viewAIGrading(){
  const ym = monthKey(todayStr());
  const g = computeGrading(ym);
  const prevYm = (()=>{ const [y,m]=ym.split('-').map(Number); const d=new Date(y,m-2,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); })();
  const prev = DB.grading.history[prevYm];
  let html = `<div class="section-title"><h2>★ ${aiT('AI Grading Assistant','एआई ग्रेडिंग सहायक')}</h2></div>`;
  html += `<div class="msg info">${aiT('This explains the score already calculated by the app\'s own configurable Local Grading Framework (Settings → Grading Framework Version:','यह ऐप के अपने कॉन्फ़िगर करने योग्य स्थानीय ग्रेडिंग ढाँचे (सेटिंग्स → ग्रेडिंग ढाँचा संस्करण:')} ${esc(DB.grading.ruleVersion)})। ${aiT('It never changes the score or grade — see SHG Grading (left menu) for the official NABARD-format assessment.','यह कभी स्कोर या ग्रेड नहीं बदलता — आधिकारिक नाबार्ड-प्रारूप आकलन के लिए एसएचजी ग्रेडिंग (बाईं मेनू) देखें।')}</div>`;
  html += `<div class="msg ${g.gradePending?'err':'ok'}"><b>${g.gradePending ? aiT('Grade Pending — data correction required','ग्रेड लंबित — डेटा सुधार आवश्यक') : (aiT('Current Grade: ','वर्तमान ग्रेड: ')+g.grade+' ('+g.overall.toFixed(1)+'%)')}</b></div>`;
  html += aiCard(aiT('Indicator-wise Breakdown','संकेतक-वार विवरण'), tbl([aiT('Indicator','संकेतक'),aiT('Value','मूल्य'),aiT('Status','स्थिति')], g.indicators.map(i=>[i.label, i.value.toFixed(1)+'%', i.value>=80?badge(aiT('Green','हरा'),'green'):i.value>=50?badge(aiT('Amber','पीला'),'amber'):badge(aiT('Red','लाल'),'red')])));
  const weak = g.indicators.filter(i=>i.value<80).sort((a,b)=>a.value-b.value);
  if(weak.length){
    html += aiCard(aiT('Reasons for Deductions / Suggested Corrective Action','कटौती के कारण / सुझाई गई सुधारात्मक कार्रवाई'), weak.map(i=>{
      const actions = {
        'Meeting Regularity': aiT('Hold meetings as per the scheduled frequency and record every meeting in the app.','निर्धारित आवृत्ति के अनुसार बैठकें करें और ऐप में हर बैठक दर्ज करें।'),
        'Attendance': aiT('Encourage fuller attendance; record attendance for every member at every meeting.','अधिक उपस्थिति को प्रोत्साहित करें; हर बैठक में हर सदस्य की उपस्थिति दर्ज करें।'),
        'Savings Regularity': aiT('Follow up with members who have not made their regular savings this month.','उन सदस्यों से संपर्क करें जिन्होंने इस माह नियमित बचत नहीं की है।'),
        'Loan Recovery': aiT('Review overdue member loans — see the Loan Recovery Assistant.','बकाया सदस्य ऋणों की समीक्षा करें — ऋण वसूली सहायक देखें।')
      };
      return `<div style="margin-bottom:6px"><b>${esc(i.label)}</b> — ${i.value.toFixed(1)}%: ${esc(actions[i.label]||aiT('Review the underlying records for this indicator.','इस संकेतक के मूल रिकॉर्ड की समीक्षा करें।'))}</div>`;
    }).join(''));
  }
  if(prev){
    const change = g.overall - prev.overall;
    html += aiCard(aiT('Comparison with Previous Month (','पिछले माह से तुलना (')+prevYm+')', aiT('Previous: ','पिछला: ')+(prev.gradePending?aiT('Pending','लंबित'):prev.grade)+' ('+prev.overall.toFixed(1)+'%) → '+aiT('Current: ','वर्तमान: ')+(g.gradePending?aiT('Pending','लंबित'):g.grade)+' ('+g.overall.toFixed(1)+'%) — '+(change>0?aiT('improved by ','सुधार हुआ ')+change.toFixed(1)+aiT(' points','अंक'):change<0?aiT('declined by ','गिरावट आई ')+Math.abs(change).toFixed(1)+aiT(' points','अंक'):aiT('unchanged','अपरिवर्तित'))+'।');
  } else {
    html += `<div class="msg info">${aiT('No saved grade snapshot found for '+prevYm+' to compare against (a snapshot is saved when that month is closed).', prevYm+' के लिए तुलना हेतु कोई सहेजा गया ग्रेड स्नैपशॉट नहीं मिला (स्नैपशॉट तब सहेजा जाता है जब वह माह बंद किया जाता है)।')}</div>`;
  }
  html += `<div class="row"><button class="btn secondary" onclick="go('grading')">${aiT('Open SHG Grading','एसएचजी ग्रेडिंग खोलें')}</button></div>`;
  return html;
}

/* ---------------- AI SHG Business Adviser (uses only data actually tracked by this app) ---------------- */
function viewAIBusiness(){
  const c = aiContext();
  let html = `<div class="section-title"><h2>📈 ${aiT('AI SHG Business Adviser','एआई एसएचजी व्यवसाय सलाहकार')}</h2></div>`;
  html += `<div class="msg info">${aiT('Observations are calculated only from data this app actually tracks (savings, loans, cash flow, corpus). This app does not track member-level enterprise sales, purchases, stock or debtors, so those figures are shown as "Data not available" rather than estimated.','अवलोकन केवल उस डेटा से गणना किए जाते हैं जो यह ऐप वास्तव में ट्रैक करता है (बचत, ऋण, नकदी प्रवाह, कॉर्पस)। यह ऐप सदस्य-स्तरीय उद्यम बिक्री, खरीद, स्टॉक या देनदार ट्रैक नहीं करता, इसलिए उन आँकड़ों को अनुमानित करने के बजाय "डेटा उपलब्ध नहीं" दिखाया जाता है।')}</div>`;
  const loanToCorpus = c.corpus.total>0 ? (c.totalLoanOutstanding/c.corpus.total*100) : null;
  const savingsToLoan = c.totalLoanOutstanding>0 ? (c.totalSavings/c.totalLoanOutstanding*100) : null;
  html += aiCard(aiT('Observations','अवलोकन'), `
    <div style="margin-bottom:8px"><b>${aiT('Loan burden vs. own funds:','अपनी निधि की तुलना में ऋण भार:')}</b> ${loanToCorpus===null?aiT('Data not available (Corpus is zero).','डेटा उपलब्ध नहीं (कॉर्पस शून्य है)।'):aiT(`Loans outstanding are ${loanToCorpus.toFixed(0)}% of Total Corpus (${rupee(c.totalLoanOutstanding)} of ${rupee(c.corpus.total)}).`, `बकाया ऋण कुल कॉर्पस का ${loanToCorpus.toFixed(0)}% है (${rupee(c.corpus.total)} में से ${rupee(c.totalLoanOutstanding)})।`)}
    ${loanToCorpus!==null && loanToCorpus>150 ? '<br><i>'+aiT('Possible implication:','संभावित प्रभाव:')+'</i> '+aiT('The SHG has lent out considerably more than its own funds, relying heavily on CIF/bank borrowings.','एसएचजी ने अपनी निधि से काफी अधिक ऋण दिया है, जो सीआईएफ/बैंक उधार पर बहुत अधिक निर्भर है।')+'<br><i>'+aiT('Suggested action:','सुझाई गई कार्रवाई:')+'</i> '+aiT('Review the repayment pace on outstanding loans and future borrowing plans.','बकाया ऋणों की चुकौती गति और भविष्य की उधार योजनाओं की समीक्षा करें।') : ''}</div>
    <div style="margin-bottom:8px"><b>${aiT('Savings coverage of loans:','ऋणों की बचत कवरेज:')}</b> ${savingsToLoan===null?aiT('No loans currently outstanding.','फिलहाल कोई ऋण बकाया नहीं है।'):aiT(`Member savings cover ${savingsToLoan.toFixed(0)}% of the loan book.`, `सदस्य बचत ऋण पुस्तिका का ${savingsToLoan.toFixed(0)}% कवर करती है।`)}</div>
    <div style="margin-bottom:8px"><b>${aiT('Cash flow (this financial year):','नकदी प्रवाह (इस वित्तीय वर्ष):')}</b> ${aiT('Income','आय')} ${rupee(c.ie.income)}, ${aiT('Expenditure','व्यय')} ${rupee(c.ie.expenditure)}, ${aiT('Surplus/(Deficit)','अधिशेष/(घाटा)')} ${rupee(c.ie.surplus)}।
    ${c.ie.surplus<0?'<br><i>'+aiT('Possible implication:','संभावित प्रभाव:')+'</i> '+aiT('Expenditure has exceeded income this year.','इस वर्ष व्यय आय से अधिक हो गया है।')+'<br><i>'+aiT('Suggested action:','सुझाई गई कार्रवाई:')+'</i> '+aiT('Review meeting/administrative expenses against income sources (interest, fines).','आय स्रोतों (ब्याज, जुर्माना) की तुलना में बैठक/प्रशासनिक व्यय की समीक्षा करें।'):''}</div>
    <div><b>${aiT('Sales / Purchases / Stock / Debtors / Creditors:','बिक्री / खरीद / स्टॉक / देनदार / लेनदार:')}</b> ${aiT('Data not available — this app does not currently track member enterprise-level business transactions.','डेटा उपलब्ध नहीं — यह ऐप फिलहाल सदस्य उद्यम-स्तरीय व्यावसायिक लेनदेन ट्रैक नहीं करता।')}</div>
  `);
  html += `<div class="msg info" style="margin-top:4px">${aiT('These are calculated observations, not financial advice. Please confirm with SHG office-bearers before acting.','ये गणना किए गए अवलोकन हैं, वित्तीय सलाह नहीं। कार्रवाई करने से पहले कृपया एसएचजी पदाधिकारियों से पुष्टि करें।')}</div>`;
  return html;
}

/* ---------------- AI Report Writer ---------------- */
const AI_REPORT_TYPES = [
  {id:'summary', en:'SHG Financial Summary', hi:'एसएचजी वित्तीय सारांश'},
  {id:'loanoutstanding', en:'Loan Outstanding Report', hi:'ऋण बकाया रिपोर्ट'},
  {id:'loanrecovery', en:'Loan Recovery Report', hi:'ऋण वसूली रिपोर्ट'},
  {id:'dataquality', en:'Data Quality Report', hi:'डेटा गुणवत्ता रिपोर्ट'},
  {id:'monthend', en:'Month-End Report', hi:'माह-अंत रिपोर्ट'},
  {id:'bankmanager', en:'Bank Manager Briefing', hi:'बैंक मैनेजर ब्रीफिंग'}
];
function aiGenerateReport(type){
  const c = aiContext();
  const rt = AI_REPORT_TYPES.find(t=>t.id===type) || {en:type, hi:type};
  const lines = [(c.shgName)+' — '+aiT(rt.en,rt.hi), aiT('Generated on ','जनरेट किया गया: ')+fmtDate(todayStr()), ''];
  if(type==='summary'){
    lines.push(aiT('Active Members: ','सक्रिय सदस्य: ')+c.activeMemberCount, aiT('Total Savings: ','कुल बचत: ')+rupee(c.totalSavings), aiT('Loan Outstanding: ','ऋण बकाया: ')+rupee(c.totalLoanOutstanding),
      aiT('Cash: ','नकद: ')+rupee(c.cash), aiT('Bank: ','बैंक: ')+rupee(c.bank), aiT('CIF Outstanding: ','सीआईएफ बकाया: ')+rupee(c.cifOutstanding), aiT('Total Corpus: ','कुल कॉर्पस: ')+rupee(c.corpus.total),
      aiT('Trial Balance: ','तलपट: ')+(c.tb.diff===0?aiT('Matched','मेल खाया'):aiT('Mismatch ','बेमेल ')+rupee(Math.abs(c.tb.diff))));
  } else if(type==='loanoutstanding'){
    c.activeLoans.forEach(l=>lines.push(l.id+' — '+(DB.members.find(m=>m.id===l.memberId)||{}).name+': '+rupee(loanOutstanding(l.id).principal)+' '+aiT('outstanding','बकाया')));
    lines.push('', aiT('Total: ','कुल: ')+rupee(c.totalLoanOutstanding));
  } else if(type==='loanrecovery'){
    if(!c.overdue.length) lines.push(aiT('No overdue loans.','कोई बकाया ऋण नहीं।'));
    c.overdue.forEach(r=>lines.push(r.memberName+' — '+aiT('Loan','ऋण')+' '+r.loan.id+': '+rupee(r.totalDue)+' '+aiT('due (Arrears ','देय (बकाया ')+rupee(r.arrears)+')'));
  } else if(type==='dataquality'){
    if(!c.dq.length) lines.push(aiT('No data-quality issues found.','कोई डेटा-गुणवत्ता समस्या नहीं मिली।'));
    c.dq.forEach(i=>lines.push('['+i.sev.toUpperCase()+'] '+i.text));
  } else if(type==='monthend'){
    monthClosingChecklist(c.ym).forEach(x=>lines.push((x.ok?'[OK] ':'[ISSUE] ')+x.label+' — '+x.detail));
  } else if(type==='bankmanager'){
    lines.push(aiT('Members: ','सदस्य: ')+c.activeMemberCount, aiT('Total Savings: ','कुल बचत: ')+rupee(c.totalSavings), aiT('Loan Outstanding: ','ऋण बकाया: ')+rupee(c.totalLoanOutstanding),
      aiT('Cash: ','नकद: ')+rupee(c.cash), aiT('Bank: ','बैंक: ')+rupee(c.bank), aiT('CIF Outstanding: ','सीआईएफ बकाया: ')+rupee(c.cifOutstanding),
      aiT('Trial Balance: ','तलपट: ')+(c.tb.diff===0?aiT('Matched','मेल खाया'):aiT('Mismatch','बेमेल')), aiT('Grading (this month): ','ग्रेडिंग (इस माह): ')+(c.grading.gradePending?aiT('Pending','लंबित'):c.grading.grade));
  }
  return lines.join('\n');
}
function viewAIReports(){
  const u = (window.__aiReportUI = window.__aiReportUI || {type:'summary'});
  let html = `<div class="section-title"><h2>📝 ${aiT('AI Report Writer','एआई रिपोर्ट लेखक')}</h2></div>`;
  html += `<div class="msg info">${aiT('Reports are assembled only from this app\'s own stored data. Preview, then print or copy.','रिपोर्ट केवल इस ऐप के अपने संग्रहीत डेटा से तैयार की जाती हैं। पूर्वावलोकन करें, फिर प्रिंट या कॉपी करें।')}</div>`;
  html += `<div class="card"><div class="field"><label>${aiT('Report','रिपोर्ट')}</label><select onchange="window.__aiReportUI.type=this.value; render()">${AI_REPORT_TYPES.map(t=>`<option value="${t.id}" ${u.type===t.id?'selected':''}>${esc(aiT(t.en,t.hi))}</option>`).join('')}</select></div></div>`;
  const text = aiGenerateReport(u.type);
  window.__aiReportText = text;
  html += `<div class="card"><h3>${aiT('Preview','पूर्वावलोकन')}</h3><pre style="white-space:pre-wrap;font-family:inherit;font-size:13.5px">${esc(text)}</pre>
    <div class="row"><button class="btn secondary" onclick="window.print()">${aiT('Print','प्रिंट')}</button><button class="btn secondary" onclick="aiShareReport()">${aiT('Share','साझा करें')}</button></div></div>`;
  return html;
}
function aiShareReport(){ shareText((DB.profile.name||'SHG')+' — '+aiT('AI Report','एआई रिपोर्ट'), window.__aiReportText||''); }

/* ---------------- AI Training Assistant ---------------- */
const AI_TRAINING_KB = [
  {kw:['gross profit','सकल लाभ'], en:'Gross Profit = Sales − Cost of Goods Sold. It shows what a business earns from its core trading activity before overheads. Example: an SHG member sells ₹10,000 of goods that cost her ₹7,000 to buy/make — her Gross Profit is ₹3,000.',
    hi:'सकल लाभ = बिक्री − बेचे गए माल की लागत। यह दिखाता है कि व्यवसाय अपनी मुख्य व्यापारिक गतिविधि से ओवरहेड्स से पहले क्या कमाता है। उदाहरण: एक एसएचजी सदस्य ₹10,000 का माल बेचती है जिसे खरीदने/बनाने में उसे ₹7,000 खर्च हुए — उसका सकल लाभ ₹3,000 है।'},
  {kw:['loan outstanding','ऋण बकाया'], en:'Loan Outstanding is the principal amount a member still owes on a loan, after subtracting all principal she has repaid so far. Example: she borrowed ₹10,000 and has repaid ₹4,000 principal — her Loan Outstanding is ₹6,000.',
    hi:'ऋण बकाया वह मूलधन राशि है जो एक सदस्य पर अभी भी बकाया है, अब तक चुकाए गए सभी मूलधन को घटाने के बाद। उदाहरण: उसने ₹10,000 उधार लिया और ₹4,000 मूलधन चुकाया — उसका ऋण बकाया ₹6,000 है।'},
  {kw:['debtor holding period','debtor','देनदार'], en:'Debtor Holding Period shows, on average, how many days it takes to collect cash from credit sales. A longer period means more of the business\'s money is tied up in unpaid customer bills.',
    hi:'देनदार धारण अवधि दिखाती है कि उधार बिक्री से नकद वसूलने में औसतन कितने दिन लगते हैं। लंबी अवधि का मतलब है कि व्यवसाय का अधिक पैसा अवैतनिक ग्राहक बिलों में फँसा है।'},
  {kw:['trial balance','तलपट'], en:'A Trial Balance lists every account\'s Debit and Credit balance. Because every transaction is recorded as an equal Debit and Credit (double-entry), Total Debit must always equal Total Credit — if it doesn\'t, something was recorded incorrectly.',
    hi:'तलपट (Trial Balance) हर खाते का डेबिट और क्रेडिट शेष सूचीबद्ध करता है। चूँकि हर लेनदेन बराबर डेबिट और क्रेडिट (दोहरी-प्रविष्टि) के रूप में दर्ज होता है, कुल डेबिट हमेशा कुल क्रेडिट के बराबर होना चाहिए — यदि नहीं, तो कुछ गलत दर्ज हुआ है।'},
  {kw:['cash flow','नकदी प्रवाह'], en:'Cash Flow is the movement of actual cash in and out of the SHG — savings collected, loans disbursed, repayments received, expenses paid. It is different from profit, since profit can include amounts not yet received or paid in cash.',
    hi:'नकदी प्रवाह एसएचजी में और बाहर वास्तविक नकद की गति है — एकत्रित बचत, वितरित ऋण, प्राप्त चुकौती, भुगतान किए गए व्यय। यह लाभ से अलग है, क्योंकि लाभ में वे राशियाँ भी शामिल हो सकती हैं जो अभी नकद में प्राप्त या भुगतान नहीं हुई हैं।'},
  {kw:['shg example','give an shg example','उदाहरण'], en:'Example: An SHG collects ₹100 savings from 10 members (₹1,000), lends ₹5,000 to one member for a shop, and that member repays ₹500 principal + ₹50 interest at the next meeting — the ₹50 interest becomes SHG income.',
    hi:'उदाहरण: एक एसएचजी 10 सदस्यों से ₹100 बचत एकत्र करता है (₹1,000), एक सदस्य को दुकान के लिए ₹5,000 उधार देता है, और वह सदस्य अगली बैठक में ₹500 मूलधन + ₹50 ब्याज चुकाता है — ₹50 ब्याज एसएचजी की आय बन जाता है।'},
  {kw:['quiz','10 quiz','practical exercise','प्रश्नोत्तरी'], en:'Try this: 1) What is the double-entry rule? 2) What increases Cash but not Bank? 3) What is Loan Outstanding? 4) Why must Trial Balance balance? 5) What is Corpus? — check your answers against the Help & Training section.',
    hi:'यह आज़माएँ: 1) दोहरी-प्रविष्टि नियम क्या है? 2) क्या नकद बढ़ाता है पर बैंक नहीं? 3) ऋण बकाया क्या है? 4) तलपट का संतुलित होना क्यों ज़रूरी है? 5) कॉर्पस क्या है? — अपने उत्तर सहायता व प्रशिक्षण अनुभाग से जाँचें।'}
];
function aiTrainingAsk(q){
  const ql = (q||'').toLowerCase();
  const hit = AI_TRAINING_KB.find(e=>e.kw.some(k=>ql.includes(k)));
  return hit ? aiT(hit.en, hit.hi) : null;
}
function viewAITraining(){
  let html = `<div class="section-title"><h2>🎓 ${aiT('AI Training Assistant','एआई प्रशिक्षण सहायक')}</h2></div>`;
  html += `<div class="msg info">${aiT('Simple explanations and practical SHG examples for members, Vitta Sakhis, bank managers and officials — offline, rule-based.','सदस्यों, वित्त सखियों, बैंक मैनेजरों और अधिकारियों के लिए सरल स्पष्टीकरण और व्यावहारिक एसएचजी उदाहरण — ऑफ़लाइन, नियम-आधारित।')}</div>`;
  html += `<div class="card"><form onsubmit="return aiTrainingSubmit(event)">
    <div class="field"><label>${aiT('Ask a training question','एक प्रशिक्षण प्रश्न पूछें')}</label><input name="q" id="aiTrainingInput" placeholder="${aiT('e.g. Explain gross profit simply.','जैसे: सकल लाभ सरल भाषा में समझाएँ।')}" autocomplete="off"></div>
    <button class="btn" type="submit">${aiT('Ask','पूछें')}</button>
  </form></div>`;
  if(window.__aiTrainingChat && window.__aiTrainingChat.length){
    html += `<div class="card"><h3>${aiT('Conversation','बातचीत')}</h3>`;
    window.__aiTrainingChat.slice().reverse().forEach(c=>{
      html += `<div style="margin-bottom:12px"><div style="font-weight:600;color:var(--navy-2);font-size:13px">${aiT('You asked','आपने पूछा')}</div><div style="font-size:13.5px;margin-bottom:6px">${esc(c.q)}</div>
        <div style="font-weight:600;color:var(--muted);font-size:12px">${aiT('Training Assistant','प्रशिक्षण सहायक')}</div><div style="font-size:13.5px">${esc(c.a)}</div></div>`;
    });
    html += `</div>`;
  }
  const quick = [
    ['Explain gross profit simply.','सकल लाभ सरल भाषा में समझाएँ।'],
    ['Explain loan outstanding.','ऋण बकाया समझाएँ।'],
    ['Explain Trial Balance.','तलपट समझाएँ।'],
    ['Explain cash flow.','नकदी प्रवाह समझाएँ।'],
    ['Give an SHG example.','एक एसएचजी उदाहरण दें।'],
    ['Create 10 quiz questions.','10 प्रश्नोत्तरी प्रश्न बनाएँ।']
  ];
  html += aiCard(aiT('Try asking…','यह पूछ कर देखें…'), `<div class="row" style="flex-wrap:wrap">${quick.map(([en,hi])=>`<button type="button" class="btn small secondary" style="margin:3px" onclick="aiTrainingQuick('${esc(en).replace(/'/g,"\\'")}')">${esc(aiT(en,hi))}</button>`).join('')}</div>`);
  return html;
}
function aiTrainingSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('aiTrainingInput');
  const q = inp.value; if(!q.trim()) return false;
  const a = aiTrainingAsk(q) || aiT('I don\'t have a ready answer for that yet. Try one of the suggested questions below, or rephrase using a simple accounting term.','इसका मेरे पास अभी तैयार उत्तर नहीं है। नीचे दिए गए सुझाए गए प्रश्नों में से कोई आज़माएँ, या किसी सरल लेखांकन शब्द का उपयोग करके फिर से पूछें।');
  window.__aiTrainingChat = window.__aiTrainingChat || [];
  window.__aiTrainingChat.push({q,a});
  ROUTE='aitraining'; render();
  return false;
}
function aiTrainingQuick(q){
  const a = aiTrainingAsk(q) || aiT('I don\'t have a ready answer for that yet.','इसका मेरे पास अभी तैयार उत्तर नहीं है।');
  window.__aiTrainingChat = window.__aiTrainingChat || [];
  window.__aiTrainingChat.push({q,a});
  render();
}
