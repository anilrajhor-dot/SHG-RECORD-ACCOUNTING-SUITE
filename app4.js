/* ============================================================ HELP ASSISTANT (offline, rule-based — not a live/connected AI) */
const HELP_KB = [
  {kw:['loan health','traffic light','who is late','red green','late loan','passbook','whatsapp','voice entry','speak meeting','bank package','bank ready','photo proof','photo of passbook','logo','reminder','practice mode','practice','compare groups','year in review','smart tools'], a:'Smart Tools (left menu): Loan Health shows every running loan as green / amber / red from your own books (this app\'s simple guide, not an official rule). WhatsApp Passbook makes each member a picture of her savings, loan and last entries to send on WhatsApp. Speak the Meeting lets you say names and amounts, check them, then post. Bank-Ready Package is one printable page for the branch. Photo Proof & Logo keeps passbook / register photos and a logo for printed statements. Compare Groups loads many backups side by side for VO / CLF staff. Year in Review summarises the financial year. Practice mode (Dashboard) lets a new treasurer try everything on sample data without saving. Reminders show on the Dashboard whenever the app is opened.'},
  {kw:['daily entries','daily entry','excel entries','upload entries','post date wise','date wise','datewise','savings sheet','upload savings','upload repayment','upload expenses','transaction upload','sheet for entries'], a:'Daily Entries Upload (left menu → System) lets you enter a whole period\'s savings, withdrawals, loans given, repayments (principal and interest), fines, expenses, bank deposits, bank interest, donations, CIF received / CIF repayments and Revolving Fund received from ONE Excel sheet. Download the sheet, fill one row per entry (date like 05-10-2026, entry type, member name exactly as in the Members list, amount, Cash/Bank), save it as CSV and choose it. The app first CHECKS every row and lists each problem with its row number — nothing is saved until all rows are correct and you press Post. Then it posts date by date through the normal accounting engine (cash-in before cash-out each day, a withdrawal can never exceed the member\'s balance, a repayment can never exceed the loan balance, cash can never go negative) and can create a meeting record for each date. Cash Book, Bank Book, Ledger, Trial Balance, passbooks, Registers, Grading and Monthly Statements build themselves. The same file cannot be posted twice by mistake. Members must already be in the app; opening balances and old loans go through Bulk Data Import. Bank loans to the SHG (TL/CC) are entered on their own screen.'},
  {kw:['entry not saved','not saved','entry rejected','fix button','difference guard','integrity','reason and fix','pop-up','popup'], a:'After every entry the app checks that the books still agree: the Trial Balance, the total of all member savings / member loans / CIF against the sum of the individual accounts, and that every entry is linked to its member, loan or CIF. If a NEW entry would create a difference it is NOT saved — nothing changes in your books — and a pop-up shows the reason in plain words. If a difference is already in your data (for example after a restore or import) a pop-up shows the reason with a Fix button, such as \'Fix: reverse entry V-00787\'. The Fix is an audit-trailed reversal, never a deletion, and the books are re-checked straight after. A bank statement balance that does not match the books shows a Fix button that opens Bank Reconciliation. Authorised excess repayments (with a reason) are still allowed and shown only as a warning.'},
  {kw:['video','tutorial','how to use','how to fill','hint','suggestion','punjabi','hindi language','language','what to fill','वीडियो','ਵੀਡੀਓ'], a:'Video Tutorials (left menu, or the card at the top of the Dashboard) has 9+ lessons in English, Hindi and Punjabi. Press \'Play video guide\' for an animated, narrated walkthrough with its own language buttons — it works offline. Your own recorded videos (YouTube, Google Drive or .mp4 links) can be added per lesson and language. Under every form field a grey tip shows what to fill with an example, and an orange warning appears at once if the value looks wrong (mobile not 10 digits, IFSC wrong, very large amount, interest rate above 36%, future date). Use the EN / हिं / ਪੰ buttons at the top to change the whole app\'s language. Hindi and Punjabi narration needs a Hindi/Punjabi voice installed on the phone; otherwise the written steps are shown.'},
  {kw:['upload','import','existing data','existing shg','already running','migrate','migration','excel','csv','template','bulk','opening savings','existing loan','old data','old records'], a:migrationHelpTextEN()},
  {kw:['savings','saving','collect savings','record savings'], a:'Go to Meetings → Conduct New Meeting and enter each member\'s savings amount, or use Savings → "Record a Standalone Savings / Withdrawal Entry" for a one-off entry. The app posts Debit Cash/Bank, Credit Member Savings automatically.'},
  {kw:['loan','disburse','disbursement','new loan','issue loan'], a:'Record a new loan from Loans → "+ New Loan", or directly inside a Meeting under "New Loan Disbursed at this Meeting". You set the principal, interest rate and number of instalments — nothing is hard-coded.'},
  {kw:['repay','repayment','instalment','installment','emi'], a:'Repayments are entered per member during a Meeting (Repay Principal / Repay Interest columns), or you can post a Journal Voucher under Transactions if it happens outside a meeting. The app automatically reduces the loan\'s outstanding principal and credits Interest Income for the interest portion.'},
  {kw:['cif','community investment fund'], a:'Go to CIF → "+ Record CIF Received". Enter the source, amount, rate and repayment period. This posts Debit Bank/Cash, Credit CIF (a liability, since it is repayable).'},
  {kw:['trial balance','tb','not matching','not balanced','mismatch'], a:'A Trial Balance mismatch should not normally happen, since every voucher enforces equal debit and credit. If you see one, check Data Quality Check for the exact issue, and check whether a backup was restored partway or a browser tab was closed mid-entry.'},
  {kw:['balance sheet','bs'], a:'The Balance Sheet is generated automatically under Financial Statements from your Cash, Bank, Loan and Savings ledgers — you never fill it in manually. If assets and liabilities don\'t match, open Data Quality Check.'},
  {kw:['backup','restore','lost data','device change','new phone'], a:'Go to Backup & Restore → "Download Backup (.json)" regularly, and keep the file somewhere safe (email to yourself, cloud drive, Working Copy). To move to a new device, open this same HTML file there and use "Restore from File" with that backup.'},
  {kw:['demo','test data','remove demo','clear demo'], a:'"Load Sample Demo Data" generates ~18 months of randomised, clearly-tagged demo data. Use "Clear Demo Data" (Dashboard, Backup & Restore, or Health Check) at any time — clearing it never affects real entries. This is separate from "Complete Sample Data" (ask about "complete sample data" for that one).'},
  {kw:['complete sample data'], a:'Complete Sample Data (Backup & Restore) is a deterministic, fully-filled 15-member dataset spanning 1-Apr-2025 to today, useful for training/demonstration since every menu has real entries. Download it as a JSON file; to bring it into another copy of the app, use "Import / Upload Additional Data (Merge)" and pick that file — do NOT use "Restore from Backup" with this file, since that function expects a full backup, not a sample-data file.'},
  {kw:['grading','grade','shg grade'], a:'SHG Grading (left menu) auto-calculates a monthly grade from your existing records — meetings, attendance, savings, loan recovery and bookkeeping quality — using a configurable/local framework (reconfigure its weights in Settings to match your SRLM\'s exact formula). The same screen also reproduces the Official NABARD Grading (Format 1 Fresh Linkage / Format 2 Repeat Linkage) exactly, with its own Period From/To picker and a "Basis"/"How this was calculated" note on every figure.'},
  {kw:['panchsutra','five pillar','five pillars'], a:'The Panchsutra chart (Dashboard) scores the five DAY-NRLM pillars — Regular Meetings, Regular Savings, Regular Inter-loaning, Timely Repayment, Updated Books of Accounts — always as a rolling AVERAGE of the last 6 months, so it never shows a false 0% right after a new month begins. For one specific month instead, go to SHG Grading and use the "Panchsutra — Specific Month" dropdown.'},
  {kw:['register','registers','print register','share register'], a:'Registers (Printable) in the left menu auto-prepares all 15 standard DAY-NRLM SHG Books/Registers (Members, Minutes, Savings, Internal Loan, Loan Repayment, Cash Book, Bank Book, General Ledger, Member-wise Ledger, Stock/Asset, Receipts & Payments, Income & Expenditure, Trial Balance, Balance Sheet, Loan/CIF) plus Meeting, Attendance, Interest and Pass Book registers. Each one has View (print preview), Share (sends ready WhatsApp/Email text) and Print buttons.'},
  {kw:['negative cash','cash negative','cash below zero'], a:'The app will not let any entry post if it would take Cash in Hand below zero (except a reversal) — it blocks the entry with an error instead, so you always know immediately when a posting is actually impossible with the cash on hand, rather than discovering a negative cash balance later.'},
  {kw:['flat interest','reducing balance','interest method'], a:'New Loan and new CIF forms now offer only Reducing-Balance interest (the standard method), so "Flat" is no longer a choice for new loans/CIF. Any older loan already carrying "Flat" from a restored backup still calculates and schedules correctly.'},
  {kw:['duplicate entry','duplicate warning','entered twice','posted twice'], a:'Both the Meeting screen and the Journal Voucher screen warn you (with "Post Anyway" / "Cancel") if an entry looks like it may already be posted — same member, same amount, same or very close date — so an accidental double-entry is caught before saving. A genuine repeat transaction is never blocked, only flagged for a second look.'},
  {kw:['due date','overdue reminder','cc due','bank loan due','term loan due'], a:'Once a Bank Loan (Term Loan) or Cash Credit facility\'s next instalment/interest falls due, a red reminder banner appears on EVERY screen (not just the Dashboard) naming the facility, account number and days overdue. It stays until a Drawal/Repayment is actually posted against that facility under Bank Loan to SHG.'},
  {kw:['monthly statement','monthly member statement','bulk statement','whatsapp statement','send statement','print statement','print all members','consolidated statement','consolidated monthly'], a:'Monthly Member Statements (Records → Statements) is a printable monthly SHG record. Pick a Financial Year and Month (default: the previous completed month) and the app builds, strictly as at that month-end, each member\'s Savings statement, a separate section for every loan (principal and interest kept apart, with instalments due, arrears and next due date), the month\'s transactions, and the member\'s position at month-end. A Consolidated Monthly Statement for the whole SHG adds savings and loan summaries, CIF / Revolving Fund / Bank Term Loan / Cash Credit shown separately, Receipts & Payments, accounting control checks and a signature block for President, Secretary and Treasurer. Print All Members prints the cover, the consolidated statement, every member on a new A4 page, and a control summary — after first running validation (you may view errors or print anyway). WhatsApp/Email carry only a short summary. Statement History records Generated, Printed, Shared and Sent separately; only Mark as Sent marks sent. Nothing is entered twice and no figure is calculated separately from the books, so a closed month can be reproduced later even after new transactions are entered.'},
  {kw:['average corpus','group corpus','opening corpus','closing corpus'], a:'Average Group Corpus, wherever it is used (NABARD Grading\'s Velocity of Lending, Panchsutra\'s Inter-loaning score), is calculated as (Opening Corpus + Closing Corpus) ÷ 2 for the exact period being assessed — both figures are reconstructed from the ledger exactly as they stood on those dates, not approximated from today\'s corpus.'},
  {kw:['difference','mismatch','discrepancy','not tally'], a:'Ask AI (not this Help Assistant) can find every difference/mismatch in your data in one go — try asking it "are there any differences or mismatches in my data?" there. It checks the Trial Balance, every meeting\'s counted-vs-entered cash, and all critical Data Quality issues together.'},
  {kw:['lokos','upload','export data','csv'], a:'LokOS Readiness & Export shows a GREEN/AMBER/RED readiness status and lets you download validated CSV files (Members, Savings, Loans, Transactions). This app does not connect to any official API — it prepares the data for whichever mechanism your SRLM/DAY-NRLM officially authorises.'},
  {kw:['closed period','close month','reopen','cannot post','locked'], a:'If a date falls in a closed period, go to Settings → Monthly/Annual Closing and reopen that month before posting. Close periods again once corrections are done, to prevent accidental changes to finalised records.'},
  {kw:['reverse','delete transaction','wrong entry','mistake','correct entry'], a:'Never delete a posted transaction. Open Transactions / Vouchers and click "Reverse" next to the entry — this posts an equal and opposite correcting entry and keeps a full audit trail, rather than erasing history.'},
  {kw:['member','add member','new member'], a:'Go to Members → "+ Add Member". Each member gets a unique ID automatically. You can edit details or change status (Active/Inactive/Exited) at any time from the same screen.'},
  {kw:['expense','expenses'], a:'Record expenses either inside a Meeting (Meeting Expenses section) or as a Journal Voucher under Transactions, selecting the correct Expense category and Cash/Bank as credit.'},
  {kw:['cash book','bank book'], a:'Cash Book and Bank Book (left menu) show every receipt and payment for that account with a running balance — they update automatically from every module, you never fill them in directly.'},
  {kw:['data quality','error','warning'], a:'Data Quality Check flags issues like negative balances, duplicate members, missing fields or a Trial Balance mismatch, each marked 🟢 Ready / 🟠 Attention Required / 🔴 Error, with enough detail to find and fix the record.'},
  {kw:['health','health check','storage','device'], a:'Health Check (left menu) gives a one-screen status of data quality, backup age, demo data status and device storage — check it periodically, especially before a long field trip.'},
  {kw:['reconciliation','bank statement'], a:'Bank Reconciliation (left menu) compares your book bank balance with the actual bank statement, adjusting for unpresented cheques, deposits in transit, bank charges and interest credited.'}
];
function helpAiAsk(q){
  q = (q||'').toLowerCase();
  if(!q.trim()) return null;
  let best=null, bestScore=0;
  HELP_KB.forEach(entry=>{
    let score=0;
    entry.kw.forEach(k=>{ if(q.includes(k)) score += k.split(' ').length; });
    if(score>bestScore){ bestScore=score; best=entry; }
  });
  return bestScore>0 ? best.a : null;
}
function viewHelpAI(){
  let html = `<div class="section-title"><h2>Help Assistant</h2></div>`;
  html += `<div class="msg info">This is an offline, built-in assistant that matches your question against this app's own Help content — it is not a live AI model and does not connect to the internet. For anything it can't answer, see Help &amp; Training or ask your Vitta Sakhi / bank branch.</div>`;
  html += `<div class="card"><form onsubmit="return helpAiSubmit(event)">
    <div class="field"><label>Ask a question about using this app</label><input name="q" id="helpAiInput" placeholder="e.g. How do I record a loan repayment?" autocomplete="off"></div>
    <button class="btn" type="submit">Ask</button>
  </form></div>`;
  if(HELP_CHAT.length){
    html += `<div class="card"><h3>Conversation</h3>`;
    HELP_CHAT.slice().reverse().forEach(c=>{
      html += `<div style="margin-bottom:12px"><div style="font-weight:600;color:var(--navy-2);font-size:13px">You asked</div><div style="font-size:13.5px;margin-bottom:6px">${esc(c.q)}</div>
        <div style="font-weight:600;color:var(--muted);font-size:12px">Help Assistant</div><div style="font-size:13.5px;color:var(--text)">${esc(c.a)}</div></div>`;
    });
    html += `</div>`;
  }
  html += `<div class="card"><h3>Try asking about…</h3><div class="row">${['Savings','Loan repayment','CIF','Trial Balance mismatch','Backup & restore','SHG Grading','Panchsutra','Registers','Complete sample data','Due date reminder','LokOS export','Closed period','Reversing an entry'].map(t=>`<button type="button" class="btn small secondary" onclick="helpAiQuick('${esc(t)}')">${esc(t)}</button>`).join('')}</div></div>`;
  return html;
}
function helpAiSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('helpAiInput');
  const q = inp.value;
  if(!q.trim()) return false;
  const ans = helpAiAsk(q) || 'I don\'t have a ready answer for that yet. Try Help & Training in the left menu, or rephrase using a word like "savings", "loan", "repayment", "CIF", "backup", "grading" or "LokOS".';
  HELP_CHAT.push({q, a:ans});
  ROUTE='helpai'; render();
  setTimeout(()=>{ const el=document.getElementById('helpAiInput'); if(el) el.focus(); },0);
  return false;
}
function helpAiQuick(q){
  const ans = helpAiAsk(q) || 'I don\'t have a ready answer for that yet. Try Help & Training in the left menu.';
  HELP_CHAT.push({q, a:ans});
  render();
}

/* ============================================================ DEMO DATA */
// Every record created while DEMO_MODE is true carries demo:true, so it can be
// added and removed cleanly without ever touching real SHG data.
// Demo data runs from the SHG's financial year start (1-Apr-2025) all the way through the
// current month, so a new user sees a realistic, full multi-year history (year-wise statements,
// grading over a real 6-month window, bank reconciliation, TL/CC slab-wise interest, etc.) rather
// than a token few weeks of sample data.
function seedDemoDataCore(){
  DEMO_MODE = true;
  try{
    if(!DB.profile.name){
      DB.profile = Object.assign(DB.profile, {name:'DEMO — Jyoti Mahila SHG', shgId:'DEMO-001', state:'Haryana', district:'Gurugram', block:'Farrukhnagar',
        gp:'Demo GP', village:'Demo Village', voClf:'Demo VO', formationDate:'2023-04-01', meetingDay:'Monday', meetingFrequency:'Monthly',
        president:'Demo President', secretary:'Demo Secretary', treasurer:'Demo Treasurer'});
      DB.settings.demoProfileApplied = true;
    }
    if(!DB.profile.banks.length){
      DB.profile.banks.push({bank:'Demo Gramin Bank',branch:'Farrukhnagar',accno:'000DEMO0001234',ifsc:'DEMB0000001'});
      DB.settings.demoBankApplied = true;
    }
    const names = ['Sunita Devi','Rekha Kumari','Meena Yadav','Kamla Devi','Pooja Sharma','Anita Rani','Savita Devi','Geeta Kumari','Radha Devi','Suman Lata','Kavita Rani','Neelam Devi'];
    const newMembers = names.map(n=>({id:nextId('MEM'), name:n+' (DEMO)', fatherHusband:'S/o Demo', mobile:'9800000'+(100+Math.floor(Math.random()*900)), village:'Demo Village', doj:'2025-04-01', status:'Active', gender:'Female', relation:'W/o', occupation:'Agriculture', nominee:'', bankAccno:'', bankIfsc:'', demo:true}));
    DB.members = DB.members.concat(newMembers);
    const DEMO_START = '2025-04-01';
    if(accountBalance('CASH')===0 && accountBalance('BANK')===0){
      try{ postOpeningBalances(20000, 50000, DEMO_START); DB.settings.demoOpeningApplied = true; }catch(e){}
    }
    // A demo Cash Credit facility, so the TL/CC slab-wise interest tool and the NABARD Repeat
    // Linkage grading's CC-Ops auto-assessment both have real data to work with out of the box.
    let demoCC = null;
    try{
      demoCC = {id:nextId('BKLN'), type:'CC', loanAccountNo:'DEMOCC-0001', sanctionDate:DEMO_START, sanctionedAmount:100000, rate:10,
        tenureMonths:0, bankAccount:'', narration:'DEMO CC facility', status:'Active', interestSlabs:[{fromDate:DEMO_START, rate:10}], demo:true};
      DB.bankLoans.push(demoCC);
    }catch(e){}

    // Walk month-by-month from the FY start (1-Apr-2025) through the current month.
    const today = new Date();
    const endYM = today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
    const ymAdd = (ym,n)=>{ const [y,m]=ym.split('-').map(Number); const d=new Date(y,m-1+n,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
    const monthsBetweenYM = (a,b)=>{ const [ay,am]=a.split('-').map(Number); const [by,bm]=b.split('-').map(Number); return (by-ay)*12+(bm-am); };
    const totalMonths = monthsBetweenYM('2025-04', endYM);
    let lastCCInterestPosted = DEMO_START;

    for(let i=0; i<=totalMonths; i++){
      const ym = ymAdd('2025-04', i);
      let dateStr = ym+'-04';
      if(dateStr > todayStr()){
        // The 4th of this month hasn't arrived yet. Since the loop only ever runs through the
        // CURRENT month (totalMonths is derived from today's own year-month), every earlier
        // iteration's 4th has already passed — this can only be happening on the FINAL iteration,
        // for whichever few days of the current month have elapsed so far. Posting nothing at all
        // for the current month used to leave it with zero meetings/savings/repayment — which is
        // exactly what made the Dashboard's Panchsutra chart and the Grading screens show a flat
        // 0% for Regular Meetings/Savings/Inter-loaning/Repayment on the 1st-3rd of every month,
        // even though the demo SHG has 18 months of real history right behind it. Posting this
        // month's meeting on TODAY's date instead (only for the current, final month) keeps the
        // demo always showing real activity in the month the person is actually looking at.
        if(i===totalMonths) dateStr = todayStr();
        else break; // a genuinely future month — should not happen given the loop bounds, kept as a safety net
      }
      if(isPeriodClosed(dateStr)) continue;
      // These accumulate the ACTUAL amounts posted below for this month, so the meeting record
      // pushed at the end (used by the Meetings list/Details screens) reflects real figures
      // instead of hard-coded zeros that would silently disagree with the real ledger.
      let present=0, fineTotal=0, savingsTotal=0, principalTotal=0, interestTotal=0, newLoansTotal=0;
      newMembers.forEach((m,idx)=>{
        const isPresent = Math.random()>0.1;
        if(isPresent){ present++;
          const savAmt = 100+Math.round(Math.random()*50);
          try{ postTxn({date:dateStr,type:'Savings',debit:'CASH',credit:'MEMBER_SAVINGS',amount:savAmt,memberId:m.id,narration:'DEMO meeting savings — '+m.name}); savingsTotal += savAmt; }catch(e){}
          if(Math.random()<0.08){
            const fine = 20+Math.round(Math.random()*30);
            try{ postTxn({date:dateStr,type:'Fine',debit:'CASH',credit:'FINE_INCOME',amount:fine,memberId:m.id,narration:'DEMO late-attendance fine — '+m.name}); fineTotal += fine; }catch(e){}
          }
        }
        if(i===0 && idx<4){
          const amt = 5000+idx*1000;
          const loan = {id:nextId('LOAN'), memberId:m.id, purpose:'Petty business (DEMO)', sanctionDate:dateStr, disbursementDate:dateStr, principal:amt, interestRate:12, instalments:10, interestMethod:'reducing', status:'Active', nextDueDate: addMonths(dateStr,1), demo:true};
          // Only add the loan record if its disbursement actually posts — pushing it first and
          // relying on this try/catch to swallow a failed postTxn() (e.g. the demo cash balance
          // genuinely ran out that month) used to leave an orphaned loan behind: a principal the
          // Loan Register showed but the ledger never received, which is exactly what later
          // surfaced as a "ledger balance and repayment schedule disagree" Data Quality error.
          try{ postTxn({date:dateStr,type:'Disbursement',debit:'MEMBER_LOANS',credit:'CASH',amount:amt,memberId:m.id,loanId:loan.id,narration:'DEMO loan disbursed — '+m.name}); DB.loans.push(loan); newLoansTotal += amt; }catch(e){}
        }
        // A second wave of loans a year in, so the demo history shows more than one lending cycle.
        if(i===12 && idx>=4 && idx<8){
          const amt = 8000+(idx-4)*1500;
          const loan = {id:nextId('LOAN'), memberId:m.id, purpose:'Petty business, cycle 2 (DEMO)', sanctionDate:dateStr, disbursementDate:dateStr, principal:amt, interestRate:12, instalments:10, interestMethod:'reducing', status:'Active', nextDueDate: addMonths(dateStr,1), demo:true};
          try{ postTxn({date:dateStr,type:'Disbursement',debit:'MEMBER_LOANS',credit:'CASH',amount:amt,memberId:m.id,loanId:loan.id,narration:'DEMO loan disbursed — '+m.name}); DB.loans.push(loan); newLoansTotal += amt; }catch(e){}
        }
        if(i>0){
          const loan = DB.loans.filter(l=>l.memberId===m.id && l.status!=='Closed' && l.demo && l.disbursementDate<dateStr).sort((a,b)=>a.disbursementDate<b.disbursementDate?1:-1)[0];
          // Cap the repayment at what is ACTUALLY still outstanding, and skip entirely once
          // nothing is left to repay. `loanOutstanding(loan.id).principal || inst` (the previous
          // form of this line) looks like a safe fallback but is a real bug: once a loan is fully
          // repaid, outstanding is exactly 0, and `0 || inst` evaluates to `inst` in JavaScript
          // (0 is falsy) — silently posting a further instalment against an already-settled loan,
          // every month, for the rest of the demo period. That is exactly how demo loans ended up
          // showing as repaid for more than their principal, flagged as a red Data Quality error.
          const outstandingBefore = loan ? loanOutstanding(loan.id).principal : 0;
          if(loan && Math.random()>0.2 && outstandingBefore>0.5){
            const inst = Math.round(loan.principal/loan.instalments);
            const rp = Math.min(inst, outstandingBefore);
            const ri = Math.round(outstandingBefore*loan.interestRate/1200);
            try{
              postTxn({date:dateStr,type:'Loan Repayment',debit:'CASH',credit:'MEMBER_LOANS',amount:rp,memberId:m.id,loanId:loan.id,narration:'DEMO principal repayment — '+m.name});
              principalTotal += rp;
              postTxn({date:dateStr,type:'Interest Received',debit:'CASH',credit:'INTEREST_INCOME',amount:ri,memberId:m.id,loanId:loan.id,narration:'DEMO interest — '+m.name});
              interestTotal += ri;
            }catch(e){}
          }
        }
      });
      // Revolving Fund receipt — every other facility (CIF, Cash Credit) already had a demo entry
      // here, but Revolving Fund never did, leaving that menu entirely empty under Demo Data (the
      // separate "Complete Sample Data" generator always had one). Posted in the very first month,
      // same as a real SHG's RF typically arrives early in its life.
      if(i===0){ try{ postTxn({date:dateStr,type:'Revolving Fund Receipt',debit:'BANK',credit:'REVOLVING_FUND',amount:20000,narration:'DEMO Revolving Fund received from VO/CLF'}); DB.revolvingFund.push({date:dateStr,source:'Demo VO/CLF',amount:20000,rate:0,period:60,bank:'BANK',demo:true}); }catch(e){} }
      if(i===1){ try{ const demoCifId = nextId('CIF'); postTxn({date:dateStr,type:'CIF Receipt',debit:'BANK',credit:'CIF',amount:150000,cifId:demoCifId,narration:'DEMO CIF received from VO/CLF ('+demoCifId+')'}); DB.cif.push({id:demoCifId,date:dateStr,source:'Demo VO/CLF',amount:150000,rate:9,period:36,interestMethod:'reducing',frequency:'Monthly',bank:'BANK',status:'Active',demo:true});}catch(e){} }
      if(i===2 && demoCC){ try{ postTxn({date:dateStr,type:'Bank Loan Drawal',debit:'BANK',credit:'BANK_CC',amount:40000,bankLoanId:demoCC.id,narration:'DEMO CC drawal'}); }catch(e){} }
      if(i>0 && i%3===0){ try{ postTxn({date:dateStr,type:'Bank Interest Credited',debit:'BANK',credit:'BANK_INTEREST',amount:300+Math.round(Math.random()*500),narration:'DEMO quarterly bank interest credited'}); }catch(e){} }
      if(i===5){ try{ postTxn({date:dateStr,type:'Donation',debit:'CASH',credit:'DONATION_INCOME',amount:5000,narration:'DEMO donation received'}); }catch(e){} }
      // Post the CC facility's slab-wise interest every quarter, tallying with the facility's own ledger.
      if(demoCC && i>0 && i%3===0){
        try{
          const calc = computeBankLoanInterestSlabwise(demoCC.id, lastCCInterestPosted, dateStr);
          if(calc.total>0){ postTxn({date:dateStr,type:'Bank Loan Interest',debit:'INTEREST_EXPENSE',credit:'BANK',bankLoanId:demoCC.id,amount:calc.total,narration:'DEMO CC interest — slab-wise'}); }
          lastCCInterestPosted = addMonths(dateStr,1).slice(0,8)+'01';
        }catch(e){}
      }
      try{ postTxn({date:dateStr,type:'Expense',debit:'EXP_Stationery',credit:'CASH',amount:150,narration:'DEMO stationery expense'}); }catch(e){}
      // Minutes of Meeting — every demo meeting gets a real Attendance line plus one rotating
      // standard agenda item (same bilingual-friendly pool "Complete Sample Data" uses), so the
      // Meetings screen, meeting Details and the "Minutes of Meeting" register all show genuine
      // past minutes for every historical month under Demo Data too, not just for today's meeting.
      const demoAttendanceNote = 'Present ('+present+'): — individual names not tracked in Demo Data, see Attendance % above. Absent ('+(newMembers.length-present)+'): —.';
      const demoAgendaItem = SAMPLE_AGENDA_TOPICS[i % SAMPLE_AGENDA_TOPICS.length];
      DB.meetings.push({id:nextId('MTG'), date:dateStr, totalMembers:newMembers.length, present,
        totals:{savings:savingsTotal, principal:principalTotal, interest:interestTotal, newLoans:newLoansTotal, expenses:150, fines:fineTotal},
        minutes:[{topic:'Attendance', discussion:demoAttendanceNote}, demoAgendaItem], demo:true});
    }
    DB.settings.demoDataLoaded = true;
    logAudit('LOAD_DEMO','Demo SHG data generated ('+DEMO_START+' to '+todayStr()+')');
  } finally {
    DEMO_MODE = false;
  }
}
function loadDemoData(){
  if(DB.settings.demoDataLoaded){ alert('Demo data is already loaded. Use "Clear Demo Data" first if you want to regenerate it.'); return; }
  if(!confirm('This will add a demo SHG with sample members, meetings, savings, loans and CIF, clearly tagged as DEMO. Continue?')) return;
  seedDemoDataCore();
  flash('ok','Demo data loaded — every demo record is tagged internally and can be removed cleanly any time with "Clear Demo Data" in Backup & Restore.');
  render();
}
function clearDemoData(){
  if(!DB.settings.demoDataLoaded && !DB.members.some(m=>m.demo)){ alert('No demo data is currently loaded.'); return; }
  if(!confirm('Remove all demo records? Your real SHG data (if any) will not be touched.')) return;
  DB.members = DB.members.filter(m=>!m.demo);
  DB.loans = DB.loans.filter(l=>!l.demo);
  DB.meetings = DB.meetings.filter(mt=>!mt.demo);
  DB.cif = DB.cif.filter(c=>!c.demo);
  // Revolving Fund and the demo Cash Credit facility are both tagged demo:true when generated
  // (see seedDemoDataCore()), but were never actually removed here — "Clear Demo Data" claimed to
  // remove ALL demo records while silently leaving these two behind as permanent ghost entries.
  DB.revolvingFund = DB.revolvingFund.filter(r=>!r.demo);
  DB.bankLoans = DB.bankLoans.filter(b=>!b.demo);
  DB.transactions = DB.transactions.filter(t=>!t.demo);
  if(DB.settings.demoProfileApplied){
    Object.assign(DB.profile, {name:'', shgId:'', state:'', district:'', block:'', gp:'', village:'', voClf:'',
      formationDate:'', president:'', secretary:'', treasurer:''});
    DB.settings.demoProfileApplied = false;
  }
  if(DB.settings.demoBankApplied){
    DB.profile.banks = DB.profile.banks.filter(b=>b.accno!=='000DEMO0001234');
    DB.settings.demoBankApplied = false;
  }
  if(DB.settings.demoOpeningApplied){
    DB.settings.openingCash = 0; DB.settings.openingBank = 0; DB.settings.openingDate = '';
    DB.settings.demoOpeningApplied = false;
  }
  DB.settings.demoDataLoaded = false;
  logAudit('CLEAR_DEMO','All demo records removed');
  flash('ok','Demo data cleared.');
  ROUTE='dashboard'; render();
}

/* ============================================================ COMPLETE SAMPLE DATA (LEARNING) ============================================================ */
// A SEPARATE, fully deterministic dataset from the randomised "Load Sample Demo Data" above —
// every field on every record is filled in (not just the minimum needed to make a screen work),
// so a user can see every part of the app populated with realistic, complete records: 15 members
// with every Member field filled, an SHG Profile with every field filled, monthly meetings from
// 1-Apr-2025 to date each with a filled agenda (not just attendance), ₹100/member/month savings,
// member loans with real repayments, a Revolving Fund receipt (₹20,000), a CIF tranche
// (₹1,50,000, with a repayment), and BOTH a Term Loan and a Cash Credit facility borrowed by the
// SHG itself from the bank, each drawn down and partly repaid. Tagged `sample:true` throughout
// (see postTxn's SAMPLE_MODE tag) — entirely independent of the `demo:true` Load/Clear Demo Data
// feature above, so either, both or neither can be loaded at the same time without interfering.
//
// Deliberately built by constructing the same record shapes the real screens themselves save
// (Member, Meeting, Loan, CIF, Revolving Fund, Bank Loan) and posting through postTxn()/logAudit()
// directly — exactly the pattern already used by seedDemoDataCore() above — rather than by faking
// FormData through the on-screen forms, which would mean temporarily replacing the real, global
// window.FormData constructor in a function that ships in the production app.
const SAMPLE_AGENDA_TOPICS = [
  {topic:'Collection of Monthly Savings', discussion:'Monthly savings of ₹100 per member collected and entered in individual passbooks; running balances read out for verification by members present.'},
  {topic:'Review of Loan Repayments', discussion:'Instalment-wise recovery position reviewed member-wise; members with an instalment due next month reminded to keep it ready.'},
  {topic:'Loan Applications & Sanction', discussion:'Loan applications received from members discussed for purpose, amount and repayment capacity; eligible applications sanctioned by group consensus.'},
  {topic:'CIF / Bank Linkage Update', discussion:'Status of the Community Investment Fund and the SHG\'s bank credit linkage (Term Loan/Cash Credit) shared with members; utilisation and repayment discipline discussed.'},
  {topic:'Revolving Fund Utilisation Review', discussion:'Use of the Revolving Fund support received from the Village Organisation reviewed, to ensure it continues to strengthen the group\'s internal-lending corpus.'},
  {topic:'Attendance & Group Discipline', discussion:'Importance of regular attendance and timely savings/repayment discussed; members appreciated for consistent participation this month.'},
  {topic:'Health & Social Awareness', discussion:'Brief awareness discussion on hygiene, nutrition and government welfare schemes relevant to member households.'},
  {topic:'Book-keeping & Records Review', discussion:'Cashbook, ledger and member passbooks reviewed and reconciled with the bookkeeper before closing the meeting.'},
  {topic:'Preparation for Grading / Audit', discussion:'Members briefed on the upcoming SHG grading/audit process and the importance of keeping books accurate and up to date.'},
  {topic:'Livelihood & Income Generation', discussion:'Members shared updates on their individual/group livelihood activities; ideas for skill training and market linkage discussed.'}
];
function seedCompleteSampleData(){
  SAMPLE_MODE = true;
  try{
    if(!DB.profile.name){
      Object.assign(DB.profile, {
        name:'Saraswati Mahila SHG', shgId:'SHG-SAMPLE-001', state:'Haryana', district:'Gurugram', block:'Farrukhnagar',
        gp:'Kasan Gram Panchayat', village:'Kasan', voClf:'Kasan Village Organisation',
        formationDate:'2025-04-01', meetingDay:'Monday', meetingFrequency:'Monthly', financialYearStart:'04-01',
        president:'Sunita Devi', secretary:'Rekha Kumari', treasurer:'Meena Yadav', contact:'9811100001'
      });
      DB.settings.sampleProfileApplied = true;
    }
    if(!DB.profile.banks.length){
      DB.profile.banks.push({bank:'State Bank of India', branch:'Farrukhnagar', accno:'38921456700', ifsc:'SBIN0007865', upiId:'saraswatishg@sbi', upiLinked:true});
      DB.settings.sampleBankApplied = true;
    }
    const bankAcctStr = DB.profile.banks.length ? (DB.profile.banks[0].bank+' - '+DB.profile.banks[0].accno) : '';
    const meetingPlace = (DB.profile.village||'Kasan')+' Community Hall';

    // --- 15 Members, every field filled ---
    const memberSeed = [
      {name:'Sunita Devi',   husband:'Ram Kumar',       occupation:'Dairy Farming',   nominee:'Ram Kumar (Husband)'},
      {name:'Rekha Kumari',  husband:'Suresh Chand',    occupation:'Tailoring',       nominee:'Suresh Chand (Husband)'},
      {name:'Meena Yadav',   husband:'Vijay Singh',     occupation:'Agriculture',     nominee:'Vijay Singh (Husband)'},
      {name:'Kamla Devi',    husband:'Om Prakash',      occupation:'Petty Shop',      nominee:'Om Prakash (Husband)'},
      {name:'Pooja Sharma',  husband:'Ashok Kumar',     occupation:'Handicrafts',     nominee:'Ashok Kumar (Husband)'},
      {name:'Anita Rani',    husband:'Rajesh Kumar',    occupation:'Dairy Farming',   nominee:'Rajesh Kumar (Husband)'},
      {name:'Savita Devi',   husband:'Mahender Singh',  occupation:'Agriculture',     nominee:'Mahender Singh (Husband)'},
      {name:'Geeta Kumari',  husband:'Naresh Kumar',    occupation:'Tailoring',       nominee:'Naresh Kumar (Husband)'},
      {name:'Radha Devi',    husband:'Satpal Singh',    occupation:'Petty Shop',      nominee:'Satpal Singh (Husband)'},
      {name:'Suman Lata',    husband:'Jai Bhagwan',     occupation:'Handicrafts',     nominee:'Jai Bhagwan (Husband)'},
      {name:'Kavita Rani',   husband:'Dharmender',      occupation:'Dairy Farming',   nominee:'Dharmender (Husband)'},
      {name:'Neelam Devi',   husband:'Ravinder Singh',  occupation:'Agriculture',     nominee:'Ravinder Singh (Husband)'},
      {name:'Usha Rani',     husband:'Baljeet Singh',   occupation:'Poultry Farming', nominee:'Baljeet Singh (Husband)'},
      {name:'Vimla Devi',    husband:'Krishan Kumar',   occupation:'Tailoring',       nominee:'Krishan Kumar (Husband)'},
      {name:'Shanti Devi',   husband:'Hoshiyar Singh',  occupation:'Petty Shop',      nominee:'Hoshiyar Singh (Husband)'}
    ];
    const newMembers = memberSeed.map((s,idx)=>({
      id: nextId('MEM'), name:s.name, fatherHusband:s.husband, relation:'W/o', gender:'Female',
      mobile:'98111'+String(10001+idx).padStart(5,'0'),
      email:s.name.toLowerCase().replace(/[^a-z]+/g,'.')+'@sample-shg.in',
      village: DB.profile.village||'Kasan', doj:'2025-04-01', status:'Active', occupation:s.occupation, nominee:s.nominee,
      bankAccno:'3892145'+String(6800+idx).padStart(4,'0'), bankIfsc:'SBIN0007865', sample:true
    }));
    DB.members = DB.members.concat(newMembers);

    // --- Opening balances (only if this device has no cash/bank figures yet) ---
    if(accountBalance('CASH')===0 && accountBalance('BANK')===0){
      try{ postOpeningBalances(20000, 80000, '2025-04-01'); DB.settings.sampleOpeningApplied = true; }catch(e){}
    }

    // --- Revolving Fund — ₹20,000 (RF has no repayment feature in this app; a receipt is the whole record) ---
    const RF_DATE = '2025-04-07';
    try{
      postTxn({date:RF_DATE, type:'Revolving Fund Receipt', debit:'BANK', credit:'REVOLVING_FUND', amount:20000, narration:'Revolving Fund received from '+(DB.profile.voClf||'Village Organisation')});
      DB.revolvingFund.push({date:RF_DATE, source:(DB.profile.voClf||'Village Organisation'), amount:20000, rate:0, period:60, bank:'BANK', sample:true});
    }catch(e){}

    // --- CIF — ₹1,50,000, received then partly repaid ---
    const CIF_DATE = '2025-05-02';
    const cifRec = { id: nextId('CIF'), date:CIF_DATE, source:(DB.profile.voClf||'Village Organisation')+'/CLF', amount:150000, rate:9,
      period:36, interestMethod:'reducing', frequency:'Monthly', bank:'BANK', status:'Active', sample:true };
    try{
      postTxn({date:CIF_DATE, type:'CIF Receipt', debit:'BANK', credit:'CIF', amount:150000, cifId:cifRec.id, narration:'CIF received from '+cifRec.source+' ('+cifRec.id+')'});
      DB.cif.push(cifRec);
    }catch(e){}
    const CIF_REPAY_DATE = '2026-02-02';
    if(CIF_REPAY_DATE<=todayStr()){
      try{
        const cifOut = cifTrancheOutstanding(cifRec.id);
        const cifRP = Math.min(15000, cifOut);
        const cifRI = Math.round(cifOut*cifRec.rate/1200);
        if(cifRP>0) postTxn({date:CIF_REPAY_DATE, type:'CIF Repayment', debit:'CIF', credit:'BANK', amount:cifRP, cifId:cifRec.id,
          narration:'Principal repaid — '+cifRec.id+' — instalment repayment to '+cifRec.source});
        if(cifRI>0) postTxn({date:CIF_REPAY_DATE, type:'CIF Interest', debit:'INTEREST_EXPENSE', credit:'BANK', amount:cifRI, cifId:cifRec.id,
          narration:'Interest paid — '+cifRec.id});
        if(cifTrancheOutstanding(cifRec.id)<=0.5) cifRec.status='Closed';
      }catch(e){}
    }

    // --- Bank Loan to SHG: Term Loan ---
    const tl = { id: nextId('BKLN'), type:'TL', loanAccountNo:'TL-SBI-778899', sanctionDate:'2025-04-05', sanctionedAmount:300000,
      rate:9.5, tenureMonths:36, bankAccount:bankAcctStr, repayFrequency:'Monthly', instalmentAmount:9500, nextDueDate:'',
      narration:'Term Loan availed for group livelihood & income-generation activities', status:'Active',
      interestSlabs:[{fromDate:'2025-04-05', rate:9.5}], sample:true };
    DB.bankLoans.push(tl);
    logAudit('BANK_LOAN_SANCTIONED', tl.id+' (TL, A/c No. '+tl.loanAccountNo+') sanctioned — '+rupee(300000));
    try{
      postTxn({date:'2025-04-07', type:'Bank Loan Drawal', debit:'BANK', credit:'BANK_TL', amount:200000, bankLoanId:tl.id,
        narration:'Drawal against '+tl.id+' (TL) [A/c No. '+tl.loanAccountNo+' → '+bankAcctStr+'] — full disbursement received into SHG bank account'});
      tl.nextDueDate = addPeriod('2025-04-07',1,'Monthly');
    }catch(e){}
    [['2025-07-10',15000,4750], ['2026-01-10',15000,4275], ['2026-07-10',15000,3800]].forEach(([d,pr,it])=>{
      if(d>todayStr() || tl.status==='Closed') return;
      try{
        const outstanding = bankLoanOutstanding(tl.id);
        const rp = Math.min(pr, outstanding);
        if(rp<=0) return;
        postTxn({date:d, type:'Bank Loan Repayment', debit:'BANK_TL', credit:'BANK', amount:rp, bankLoanId:tl.id,
          narration:'Principal repaid — '+tl.id+' (TL) [A/c No. '+tl.loanAccountNo+' ← '+bankAcctStr+'] — instalment repayment'});
        if(it>0) postTxn({date:d, type:'Bank Loan Interest', debit:'INTEREST_EXPENSE', credit:'BANK', amount:it, bankLoanId:tl.id,
          narration:'Interest paid — '+tl.id+' (TL) [A/c No. '+tl.loanAccountNo+' ← '+bankAcctStr+'] — instalment interest'});
        if(bankLoanOutstanding(tl.id)<=0.5){ tl.status='Closed'; tl.nextDueDate=''; }
        else tl.nextDueDate = addPeriod(d, 1, tl.repayFrequency||'Monthly');
      }catch(e){}
    });

    // --- Bank Loan to SHG: Cash Credit ---
    const cc = { id: nextId('BKLN'), type:'CC', loanAccountNo:'CC-SBI-556677', sanctionDate:'2025-04-05', sanctionedAmount:150000,
      rate:11, tenureMonths:0, bankAccount:bankAcctStr, repayFrequency:'Quarterly', instalmentAmount:4125, nextDueDate:'',
      narration:'Cash Credit facility for working-capital support to internal lending', status:'Active',
      interestSlabs:[{fromDate:'2025-04-05', rate:11}], sample:true };
    DB.bankLoans.push(cc);
    logAudit('BANK_LOAN_SANCTIONED', cc.id+' (CC, A/c No. '+cc.loanAccountNo+') sanctioned — '+rupee(150000));
    try{
      postTxn({date:'2025-04-09', type:'Bank Loan Drawal', debit:'BANK', credit:'BANK_CC', amount:80000, bankLoanId:cc.id,
        narration:'Drawal against '+cc.id+' (CC) [A/c No. '+cc.loanAccountNo+' → '+bankAcctStr+'] — working-capital drawdown'});
      cc.nextDueDate = addPeriod('2025-04-09',1,'Quarterly');
    }catch(e){}
    let lastCCInt = '2025-04-09';
    ['2025-07-09','2026-01-09','2026-07-09'].forEach(d=>{
      if(d>todayStr()) return;
      try{
        const calc = computeBankLoanInterestSlabwise(cc.id, lastCCInt, d);
        if(calc.total>0) postTxn({date:d, type:'Bank Loan Interest', debit:'INTEREST_EXPENSE', credit:'BANK', bankLoanId:cc.id, amount:calc.total,
          narration:'Interest paid — '+cc.id+' (CC) [A/c No. '+cc.loanAccountNo+' ← '+bankAcctStr+'] — slab-wise interest'});
        lastCCInt = d;
        cc.nextDueDate = addPeriod(d, 1, cc.repayFrequency||'Quarterly');
      }catch(e){}
    });
    if('2026-02-09'<=todayStr()){
      try{
        const ccOut = bankLoanOutstanding(cc.id);
        const ccRP = Math.min(20000, ccOut);
        if(ccRP>0){
          postTxn({date:'2026-02-09', type:'Bank Loan Repayment', debit:'BANK_CC', credit:'BANK', amount:ccRP, bankLoanId:cc.id,
            narration:'Principal repaid — '+cc.id+' (CC) [A/c No. '+cc.loanAccountNo+' ← '+bankAcctStr+'] — partial CC principal repayment'});
          if(bankLoanOutstanding(cc.id)<=0.5){ cc.status='Closed'; cc.nextDueDate=''; }
        }
      }catch(e){}
    }

    // --- Member Loans: three "standalone" disbursement waves (like a real New Loan entry, not
    // tied to a specific meeting) covering 14 of the 15 members; the 15th member's loan is
    // sanctioned live in a meeting below (Wave C), so both disbursement paths are demonstrated ---
    // Disbursed via BANK, not cash-in-hand — these standalone waves total well beyond the SHG's
    // modest opening cash of ₹20,000 (a realistic amount for a village meeting's cash box), and
    // cash-in-hand can never go negative (postTxn() itself refuses that). A bank transfer for a
    // sanctioned loan is also simply how most SHGs actually disburse a larger loan in practice.
    function disburseSampleLoan(member, principal, rate, instalments, purpose, dateStr){
      if(dateStr>todayStr()) return null;
      const loan = { id: nextId('LOAN'), memberId:member.id, purpose, sanctionDate:dateStr, disbursementDate:dateStr, mode:'BANK',
        principal, interestRate:rate, instalments, frequency:'Monthly', interestMethod:'reducing', status:'Active',
        nextDueDate: addPeriod(dateStr,1,'Monthly'), sample:true };
      // IMPORTANT: post the disbursement FIRST, and only add the loan record to DB.loans if that
      // succeeds. Pushing the record before postTxn() could leave an orphaned loan (a record with
      // no matching transaction) if postTxn() ever throws, which produces a permanent "ledger balance
      // and repayment schedule disagree" Data Quality defect. See saveLoan()/seedDemoDataCore() for
      // the same fix applied consistently across every loan-creation path.
      try{
        postTxn({date:dateStr, type:'Disbursement', debit:'MEMBER_LOANS', credit:'BANK', amount:principal, memberId:member.id, loanId:loan.id,
          narration:'Loan disbursed (Bank transfer) — '+member.name});
        DB.loans.push(loan);
        logAudit('LOAN_SANCTION', loan.id+' sanctioned & disbursed for '+member.name+' — '+rupee(principal));
      }catch(e){}
      return loan;
    }
    const wavePurposes = ['Dairy animal purchase','Tailoring equipment','Agricultural inputs','Petty shop stock','Handicraft raw material','Dairy animal purchase','Agricultural inputs','Petty shop stock'];
    newMembers.slice(0,8).forEach((m,idx)=>disburseSampleLoan(m, 6000+idx*1000, 12, 10, wavePurposes[idx], '2025-04-02'));
    const wavePurposesB = ['Poultry farming','Handicraft raw material','Dairy animal purchase','Agricultural inputs'];
    newMembers.slice(8,12).forEach((m,idx)=>disburseSampleLoan(m, 8000+idx*1500, 12, 10, wavePurposesB[idx], '2025-10-02'));
    disburseSampleLoan(newMembers[13], 9000, 13, 6, 'Tailoring equipment upgrade', '2026-06-02');
    disburseSampleLoan(newMembers[14], 9500, 13, 6, 'Petty shop expansion', '2026-06-02');

    // --- Monthly meetings: 1-Apr-2025 through the current month, ₹100/member/month savings,
    // full attendance, loan repayments, a filled agenda every time, plus periodic expense,
    // fine, withdrawal, bank deposit and reconciliation entries so every optional field on the
    // Meeting record is exercised at least once across the run. ---
    const ymAdd = (ym,n)=>{ const [y,m]=ym.split('-').map(Number); const d=new Date(y,m-1+n,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
    const monthsBetweenYM = (a,b)=>{ const [ay,am]=a.split('-').map(Number); const [by,bm]=b.split('-').map(Number); return (by-ay)*12+(bm-am); };
    const today = new Date();
    const endYM = today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
    const totalMonths = monthsBetweenYM('2025-04', endYM);
    const presentIds = newMembers.map(m=>m.id);

    for(let i=0; i<=totalMonths; i++){
      const ym = ymAdd('2025-04', i);
      const dateStr = ym+'-04';
      if(dateStr>todayStr()) break;
      if(isPeriodClosed(dateStr)) continue;
      const meetingId = nextId('MTG');
      let savingsTotal=0, principalTotal=0, interestTotal=0, fineTotal=0, wdTotal=0, newLoansTotal=0;

      newMembers.forEach(m=>{
        try{ postTxn({date:dateStr, type:'Savings', debit:'CASH', credit:'MEMBER_SAVINGS', amount:100, memberId:m.id, meetingId,
          narration:'Meeting savings — '+m.name}); savingsTotal += 100; }catch(e){}
      });

      // A live, meeting-sanctioned new loan for the 15th member (Wave C) — the other 14 members'
      // loans were disbursed via the standalone New Loan path above.
      if(i===3){
        const nlMember = newMembers[12];
        const loan = { id: nextId('LOAN'), memberId:nlMember.id, purpose:'Poultry shed construction', sanctionDate:dateStr, disbursementDate:dateStr, mode:'CASH',
          principal:7000, interestRate:11, instalments:8, frequency:'Monthly', interestMethod:'reducing', status:'Active',
          nextDueDate: addPeriod(dateStr,1,'Monthly'), sample:true };
        try{
          postTxn({date:dateStr, type:'Disbursement', debit:'MEMBER_LOANS', credit:'CASH', amount:7000, memberId:nlMember.id, loanId:loan.id, meetingId,
            narration:'Loan disbursed — '+nlMember.name+' (sanctioned in meeting)'});
          DB.loans.push(loan);
          logAudit('LOAN_SANCTION', loan.id+' sanctioned & disbursed for '+nlMember.name+' — '+rupee(7000)+' (via meeting)');
          newLoansTotal += 7000;
        }catch(e){}
      }

      // Loan repayments — every sample loan disbursed in an EARLIER calendar month than this
      // meeting (never the same month it was disbursed in, which would collect an instalment
      // before one is actually due) gets its reducing-balance instalment collected here, capped
      // at whatever is actually still outstanding/due so nothing ever over-posts. Interest is
      // charged only on the principal actually outstanding BEFORE this instalment's principal is
      // deducted — the same reducing-balance definition generateLoanSchedule() uses everywhere
      // else — never a flat rate on the original principal.
      DB.loans.filter(l=>l.sample && l.status==='Active' && l.disbursementDate<dateStr && l.disbursementDate.slice(0,7)!==dateStr.slice(0,7)).forEach(loan=>{
        try{
          const outstanding = loanOutstanding(loan.id).principal;
          if(outstanding<=0.5) return;
          const inst = Math.round(loan.principal/loan.instalments);
          const rp = Math.min(inst, outstanding);
          const ri = Math.round(outstanding*loan.interestRate/1200);
          postTxn({date:dateStr, type:'Loan Repayment', debit:'CASH', credit:'MEMBER_LOANS', amount:rp, memberId:loan.memberId, loanId:loan.id, meetingId,
            narration:'Principal repayment — '+memberName(loan.memberId)+' ('+loan.id+')'});
          principalTotal += rp;
          if(ri>0){
            postTxn({date:dateStr, type:'Interest Received', debit:'CASH', credit:'INTEREST_INCOME', amount:ri, memberId:loan.memberId, loanId:loan.id, meetingId,
              narration:'Interest received — '+memberName(loan.memberId)+' ('+loan.id+')'});
            interestTotal += ri;
          }
          if(loanEligibleForClosure(loan)){ loan.status='Closed'; loan.nextDueDate=''; logAudit('CLOSE_LOAN', loan.id+' marked closed (fully repaid)'); }
        }catch(e){}
      });

      // A token fine (once) and a token savings withdrawal (once), so both fields are exercised.
      if(i===5){ try{ postTxn({date:dateStr, type:'Fine', debit:'CASH', credit:'FINE_INCOME', amount:20, memberId:newMembers[2].id, meetingId,
        narration:'Fine for late arrival — '+newMembers[2].name}); fineTotal += 20; }catch(e){} }
      if(i===10){ try{ postTxn({date:dateStr, type:'Savings Withdrawal', debit:'MEMBER_SAVINGS', credit:'CASH', amount:300, memberId:newMembers[5].id, meetingId,
        narration:'Savings withdrawal — '+newMembers[5].name+' (medical need)'}); wdTotal += 300; }catch(e){} }

      // A small meeting expense every time (Stationery, approved by the Secretary) — every
      // meeting's Expense field is filled, not just left at zero.
      try{ postTxn({date:dateStr, type:'Expense', debit:'EXP_Stationery', credit:'CASH', amount:100, meetingId,
        narration:'Stationery & register expense — Approved by '+(DB.profile.secretary||'Secretary')}); }catch(e){}

      // A periodic bank deposit of surplus cash, filling the Meeting record's bankDeposit field
      // (amount/bankAccount/ref) at least several times across the run.
      let bankDeposit = null;
      if(i%3===2){
        const depositAmt = Math.min(5000, Math.max(0, accountBalance('CASH')));
        if(depositAmt>100){
          const ref = 'DEP-'+dateStr.replace(/-/g,'');
          try{
            postTxn({date:dateStr, type:'Bank Deposit', debit:'BANK', credit:'CASH', amount:depositAmt, meetingId,
              narration:'Cash deposited to bank (meeting collection) — '+bankAcctStr+' · Ref# '+ref+' · Routine monthly surplus deposit'});
            bankDeposit = {amount:depositAmt, bankAccount:bankAcctStr, ref};
          }catch(e){}
        }
      }

      const attendanceNote = 'Present ('+presentIds.length+'): '+newMembers.map(m=>m.name).join(', ')+'. Absent (0): —.';
      const agendaItem = SAMPLE_AGENDA_TOPICS[i % SAMPLE_AGENDA_TOPICS.length];
      const minutes = [{topic:'Attendance', discussion:attendanceNote}, agendaItem];

      const totalCollection = Math.round((savingsTotal+principalTotal+interestTotal+fineTotal)*100)/100;
      // A single deliberate small reconciliation mismatch (once), so the "counted vs entries"
      // difference feature is also demonstrated — every other meeting reconciles exactly.
      const actualReceived = (i===8) ? Math.round((totalCollection-50)*100)/100 : totalCollection;

      DB.meetings.push({
        id: meetingId, date:dateStr, place:meetingPlace, totalMembers:newMembers.length, present:newMembers.length,
        presentIds:presentIds.slice(), absentIds:[],
        totals:{savings:savingsTotal, principal:principalTotal, interest:interestTotal, fines:fineTotal, withdrawals:wdTotal, newLoans:newLoansTotal, expenses:100},
        actualReceived, mode:'CASH', closingCash:accountBalance('CASH'), minutes, bankDeposit,
        postedBy:DB.settings.currentUserName, postedAt:nowStamp(), sample:true
      });
      logAudit('POST_MEETING', meetingId+' on '+dateStr+' — '+newMembers.length+'/'+newMembers.length+' present, total collection '+rupee(totalCollection));
    }

    DB.settings.sampleDataLoaded = true;
    logAudit('LOAD_SAMPLE','Complete Sample Data generated (2025-04-01 to '+todayStr()+')');
  } finally {
    SAMPLE_MODE = false;
  }
}
function loadCompleteSampleData(){
  if(DB.settings.sampleDataLoaded){ alert('Complete Sample Data is already loaded. Use "Clear Sample Data" first if you want to regenerate it.'); return; }
  if(!confirm('This will add a fully-filled sample SHG — 15 members, monthly meetings with agenda from 1-Apr-2025, savings, member loans, a Revolving Fund receipt, a CIF tranche and a Term Loan + Cash Credit facility — clearly tagged as SAMPLE and independent of Demo Data. Continue?')) return;
  seedCompleteSampleData();
  flash('ok','Complete Sample Data loaded — every record is tagged internally and can be removed cleanly any time with "Clear Sample Data" in Backup & Restore. Use "Download Sample Data (.json)" there to keep a copy, or to re-import it later for verification.');
  render();
}
function clearSampleData(){
  if(!DB.settings.sampleDataLoaded && !DB.members.some(m=>m.sample)){ alert('No Complete Sample Data is currently loaded.'); return; }
  if(!confirm('Remove all Complete Sample Data records? Your real SHG data (if any) and any separately-loaded Demo Data will not be touched.')) return;
  DB.members = DB.members.filter(m=>!m.sample);
  DB.loans = DB.loans.filter(l=>!l.sample);
  DB.meetings = DB.meetings.filter(mt=>!mt.sample);
  DB.cif = DB.cif.filter(c=>!c.sample);
  DB.revolvingFund = DB.revolvingFund.filter(r=>!r.sample);
  DB.bankLoans = DB.bankLoans.filter(b=>!b.sample);
  DB.transactions = DB.transactions.filter(t=>!t.sample);
  if(DB.settings.sampleProfileApplied){
    Object.assign(DB.profile, {name:'', shgId:'', state:'', district:'', block:'', gp:'', village:'', voClf:'',
      formationDate:'', president:'', secretary:'', treasurer:'', contact:''});
    DB.settings.sampleProfileApplied = false;
  }
  if(DB.settings.sampleBankApplied){
    DB.profile.banks = DB.profile.banks.filter(b=>b.accno!=='38921456700');
    DB.settings.sampleBankApplied = false;
  }
  if(DB.settings.sampleOpeningApplied){
    DB.settings.openingCash = 0; DB.settings.openingBank = 0; DB.settings.openingDate = '';
    DB.settings.sampleOpeningApplied = false;
  }
  DB.settings.sampleDataLoaded = false;
  logAudit('CLEAR_SAMPLE','All Complete Sample Data records removed');
  flash('ok','Complete Sample Data cleared.');
  ROUTE='dashboard'; render();
}
// Downloads exactly the sample-tagged subset of records, in the same shape importMergeJSON()
// expects — so after clearing Complete Sample Data from the app, this file can be brought back
// in via "Import / Upload Additional Data (Merge)" in Backup & Restore, purely for verification/
// learning, without needing to click "Load Complete Sample Data" again.
function downloadSampleDataJSON(){
  if(!DB.members.some(m=>m.sample)){ alert('No Complete Sample Data is currently loaded — nothing to download.'); return; }
  const data = {
    members: DB.members.filter(m=>m.sample),
    loans: DB.loans.filter(l=>l.sample),
    meetings: DB.meetings.filter(mt=>mt.sample),
    cif: DB.cif.filter(c=>c.sample),
    revolvingFund: DB.revolvingFund.filter(r=>r.sample),
    bankLoans: DB.bankLoans.filter(b=>b.sample),
    transactions: DB.transactions.filter(t=>t.sample),
    expenseCategories: DB.expenseCategories.slice()
  };
  downloadFile('shg_complete_sample_data_'+todayStr()+'.json', JSON.stringify(data,null,2), 'application/json');
  logAudit('SAMPLE_DATA_EXPORT','Complete Sample Data downloaded for records/re-import');
}

/* ============================================================ INIT ============================================================ */
// Last-resort safety net: every user-triggered action already has its own try/catch (each form
// submit / button handler catches its own errors, flashes a message and re-renders), but this
// single-file app has many small onclick="..." handlers, and a bug in any one of them — or a
// rejected Promise anywhere — would otherwise surface as a silently frozen or blank screen with
// no way back except losing whatever was on screen by reloading. These two handlers catch
// anything that slips through, tell the user plainly instead of going silent, and try to recover
// the current screen rather than leaving it dead. A small re-entrancy guard stops this from
// looping forever if the recovery render() itself throws.
let HANDLING_GLOBAL_ERROR = false;
function handleUncaughtError(err){
  console.error('Unhandled error', err);
  if(HANDLING_GLOBAL_ERROR) return; // avoid looping if recovery itself fails
  HANDLING_GLOBAL_ERROR = true;
  try{
    flash('error', 'Something went wrong and was stopped before it could cause further problems: ' + ((err&&err.message)||err||'unknown error') + '. Nothing you had entered on this screen was saved by this action — please check and redo it if needed.');
    render();
  }catch(e2){ console.error('Recovery render also failed', e2); }
  finally{ HANDLING_GLOBAL_ERROR = false; }
}
window.addEventListener('error', function(ev){ handleUncaughtError(ev && ev.error || (ev&&ev.message)); });
window.addEventListener('unhandledrejection', function(ev){ handleUncaughtError(ev && ev.reason); });
loadDB();
if(location.hash) ROUTE = location.hash.replace('#','')||'dashboard';
window.addEventListener('hashchange', ()=>{ ROUTE = location.hash.replace('#','')||'dashboard'; render(); });
if(!DB.members.length && !DB.settings.autoSeeded){
  // First run on this device: fill and keep sample demo data automatically so the app is never empty.
  seedDemoDataCore();
  DB.settings.autoSeeded = true;
}
render();
window.loadDemoData = loadDemoData;
window.clearDemoData = clearDemoData;
