
/* ============================================================
   SHG RECORDS, ACCOUNTING & LOKOS-READY APPLICATION
   Single-file, offline-first, no backend, no build step.
   All data persists to localStorage on this device only.
   ============================================================ */

/* ---------------- Constants ---------------- */
const LS_KEY = 'shg_suite_db_v1';
const ACCOUNTS = {
  CASH:            {label:'Cash in Hand',        type:'asset'},
  BANK:            {label:'Bank Account',        type:'asset'},
  UPI:             {label:'UPI Account',         type:'asset'},
  MEMBER_LOANS:    {label:'Member Loans Outstanding', type:'asset'},
  OTHER_ASSETS:    {label:'Other Assets',         type:'asset'},
  MEMBER_SAVINGS:  {label:'Members Savings',      type:'liability'},
  CIF:             {label:'Community Investment Fund (CIF)', type:'liability'},
  REVOLVING_FUND:  {label:'Revolving Fund (RF)',  type:'liability'},
  BANK_TL:         {label:'Bank Term Loan (TL) Payable', type:'liability'},
  BANK_CC:         {label:'Bank Cash Credit (CC) Payable', type:'liability'},
  OTHER_LIABILITIES:{label:'Other Liabilities',   type:'liability'},
  SHG_FUND:        {label:'SHG Fund / Capital',   type:'equity'},
  INTEREST_INCOME: {label:'Interest Income (Internal Lending)', type:'income'},
  BANK_INTEREST:   {label:'Interest Earned on Bank Deposits', type:'income'},
  FINE_INCOME:     {label:'Fine / Penalty Income',type:'income'},
  DONATION_INCOME: {label:'Donations Received',   type:'income'},
  OTHER_INCOME:    {label:'Other Income',         type:'income'},
  INTEREST_EXPENSE:{label:'Interest Paid on Bank Loan', type:'expense'}
};
const FUND_ACCOUNTS = ['CASH','BANK','UPI']; // the only accounts that represent money actually in hand — used to build "mode" selectors everywhere
const DEFAULT_EXPENSE_CATS = ['Stationery','Meeting Expenses','Training','Travel','Bank Charges','Audit','VO/CLF Contribution','Refreshments','Office Expenses','Other Approved Expenses'];
const ROLES = ['SHG Admin','Bookkeeper','President/Secretary','Vitta Sakhi/Bank Sakhi','Auditor'];

/* ---------------- Hindi translations (English text -> Hindi text) ----------------
   Applied as a DOM pass after every render (see translatePage/translateNode). Only
   exact matches on app chrome — nav, headers, buttons, field labels, table headers,
   badges — are translated. Member names, narrations, and other data the user types
   in are never touched, so nothing entered in the app gets silently rewritten. */
const TRANSLATIONS = {
  'Video Tutorials':'वीडियो ट्यूटोरियल','Smart Tools':'स्मार्ट टूल्स','SmartSakhi':'स्मार्टसखी','Health & Early Warnings':'सेहत और पूर्व चेतावनी','Bank Loan Readiness':'बैंक ऋण तैयारी','Member Financial Passport':'सदस्य वित्तीय पासपोर्ट','Notifications':'सूचनाएँ','Financial Literacy Academy':'वित्तीय साक्षरता अकादमी','Evidence Register':'प्रमाण रजिस्टर','Loan Health 🚦':'ऋण की सेहत 🚦','WhatsApp Passbook':'व्हाट्सऐप पासबुक','Speak the Meeting':'बोलकर बैठक भरें','Bank-Ready Package':'बैंक के लिए तैयार फ़ाइल','Photo Proof & Logo':'फ़ोटो प्रमाण और लोगो','Compare Groups':'समूहों की तुलना','Year in Review':'साल की झलक','Daily Entries Upload':'दैनिक प्रविष्टि अपलोड','Bank Loan to SHG':'समूह को बैंक ऋण','Corpus':'कॉर्पस (कोष)',
  // Nav groups
  'Overview':'अवलोकन','Field Operations':'फील्ड कार्य','Accounting':'लेखांकन',
  'Quality & Compliance':'गुणवत्ता एवं अनुपालन','Records':'अभिलेख','System':'सिस्टम',
  'Statements':'विवरण','Monthly Member Statements':'मासिक सदस्य विवरण','Consolidated Monthly Statement':'समेकित मासिक विवरण','Month-wise Savings & Loan Statement – Printable SHG Record':'माह-वार बचत एवं ऋण विवरण – मुद्रण योग्य एसएचजी अभिलेख','Generate Monthly Statements':'मासिक विवरण तैयार करें','Print All Members – Monthly Statements':'सभी सदस्यों का मासिक विवरण प्रिंट करें','View Statement':'विवरण देखें','Print Statement':'विवरण प्रिंट करें','Statement History':'विवरण इतिहास','Financial Year':'वित्तीय वर्ष','Month':'माह','From Date':'आरंभ तिथि','To Date':'अंतिम तिथि','View Consolidated':'समेकित देखें','Print Consolidated':'समेकित प्रिंट करें','Mark This Month as Sent':'इस माह को भेजा हुआ चिह्नित करें','Open / Regenerate':'खोलें / पुनः तैयार करें','Opening Savings':'प्रारंभिक बचत','Closing Savings':'अंतिम बचत','Loan O/S (closing)':'ऋण शेष (अंतिम)','Overdue (closing)':'अतिदेय (अंतिम)','Statement':'विवरण',
  // Nav items / section titles
  'Dashboard':'डैशबोर्ड','SHG Profile':'एसएचजी प्रोफ़ाइल','Members':'सदस्य','Meetings':'बैठकें',
  'Savings':'बचत','Loans':'ऋण','CIF':'सीआईएफ','Transactions / Vouchers':'लेन-देन / वाउचर',
  'Cash Book':'नकद बही','Bank Book':'बैंक बही','General Ledger':'सामान्य खाता बही',
  'Trial Balance':'तलपट','Financial Statements':'वित्तीय विवरण','Bank Reconciliation':'बैंक समाधान',
  'Data Quality Check':'डेटा गुणवत्ता जाँच','Health Check':'स्वास्थ्य जाँच','SHG Grading':'एसएचजी ग्रेडिंग',
  'LokOS Data Readiness & Export':'लोकओएस डेटा तैयारी व निर्यात','Audit Trail':'ऑडिट ट्रेल',
  'Reports':'रिपोर्ट','Member Statement':'सदस्य विवरण','Backup & Restore':'बैकअप व पुनर्स्थापन',
  'Settings':'सेटिंग्स','Help & Training':'सहायता व प्रशिक्षण','Help Assistant':'सहायता सहायक',
  'Member Register':'सदस्य रजिस्टर','SHG Meetings':'एसएचजी बैठकें','Savings Register':'बचत रजिस्टर',
  'Member Loans':'सदस्य ऋण','CIF Management':'सीआईएफ प्रबंधन','About This Application':'इस एप्लिकेशन के बारे में',
  'Get Started':'शुरू करें','Recent Transactions':'हाल के लेन-देन','New Journal Voucher':'नया जर्नल वाउचर',
  'New Loan':'नया ऋण','Record CIF Received':'प्राप्त सीआईएफ दर्ज करें','Bank Accounts':'बैंक खाते',
  'Add Bank Account':'बैंक खाता जोड़ें','Opening Balances':'प्रारंभिक शेष','Expense Categories':'व्यय श्रेणियाँ',
  'Monthly / Annual Closing':'मासिक / वार्षिक समापन','Grading Framework Version':'ग्रेडिंग ढाँचा संस्करण',
  'Current User':'वर्तमान उपयोगकर्ता','Reset Application':'एप्लिकेशन रीसेट करें',
  'Restore from Backup':'बैकअप से पुनर्स्थापित करें','Export Full Backup':'पूर्ण बैकअप निर्यात करें',
  'Backup Status':'बैकअप स्थिति','Demo Data':'डेमो डेटा','Device & Browser':'डिवाइस व ब्राउज़र',
  'Data Quality Detail':'डेटा गुणवत्ता विवरण','Data Quality Snapshot':'डेटा गुणवत्ता स्नैपशॉट',
  'Sample Demo Data':'नमूना डेमो डेटा','Conduct Meeting':'बैठक आयोजित करें',
  'Record a Standalone Savings / Withdrawal Entry':'स्वतंत्र बचत / निकासी प्रविष्टि दर्ज करें',
  'Reconciliation vs Local Accounting Records':'स्थानीय लेखा अभिलेखों से मिलान',
  'Income & Expenditure Account':'आय-व्यय खाता','Monthly Grading History':'मासिक ग्रेडिंग इतिहास',
  'Try asking about…':'इनके बारे में पूछें…','Conversation':'बातचीत',
  // Buttons
  'Save':'सहेजें','Add':'जोड़ें','Edit':'संपादित करें','Cancel':'रद्द करें','Remove':'हटाएँ',
  'Reverse':'उलटें','Reopen':'फिर से खोलें','Reconcile':'मिलान करें','Ask':'पूछें',
  'Save Profile':'प्रोफ़ाइल सहेजें','Save Member':'सदस्य सहेजें','Post Meeting':'बैठक पोस्ट करें',
  'Post Voucher':'वाउचर पोस्ट करें','Post Entry':'प्रविष्टि पोस्ट करें','Post CIF Receipt':'सीआईएफ प्राप्ति पोस्ट करें',
  'Disburse Loan':'ऋण वितरित करें','Mark Closed':'बंद के रूप में चिह्नित करें','Close Period':'अवधि बंद करें',
  'Set Up SHG Profile':'एसएचजी प्रोफ़ाइल सेट करें','Add Members':'सदस्य जोड़ें',
  'Load Sample Demo Data':'नमूना डेमो डेटा लोड करें','Clear Demo Data':'डेमो डेटा हटाएँ',
  'Take Backup Now':'अभी बैकअप लें','Download Backup (.json)':'बैकअप डाउनलोड करें (.json)',
  'Restore from File':'फ़ाइल से पुनर्स्थापित करें','Erase All Data':'सभी डेटा मिटाएँ',
  'Export Members CSV':'सदस्य सीएसवी निर्यात करें','Export Savings CSV':'बचत सीएसवी निर्यात करें',
  'Export Loans CSV':'ऋण सीएसवी निर्यात करें','Export Transactions CSV':'लेन-देन सीएसवी निर्यात करें',
  // Field labels
  'Date':'दिनांक','Amount ₹':'राशि ₹','Amount ₹ *':'राशि ₹ *','Name':'नाम','Name *':'नाम *',
  'Member':'सदस्य','Member (optional)':'सदस्य (वैकल्पिक)','Member *':'सदस्य *','Mobile':'मोबाइल',
  'Village':'गाँव','Status':'स्थिति','Narration':'विवरण','Type':'प्रकार','Purpose':'उद्देश्य',
  'Occupation':'व्यवसाय','Nominee':'नामिती','President':'अध्यक्ष','Secretary':'सचिव',
  'Treasurer / Bookkeeper':'कोषाध्यक्ष / बहीखाता लेखक','Contact Details':'संपर्क विवरण',
  'State':'राज्य','District':'ज़िला','Block':'ब्लॉक','Gram Panchayat':'ग्राम पंचायत','VO / CLF':'वीओ / सीएलएफ',
  'Formation Date':'गठन तिथि','Meeting Day':'बैठक दिवस','Meeting Frequency':'बैठक आवृत्ति',
  'SHG ID':'एसएचजी आईडी','SHG Name *':'एसएचजी नाम *','Financial Year Start (MM-DD)':'वित्तीय वर्ष आरंभ (MM-DD)',
  'Bank Name':'बैंक का नाम','Branch':'शाखा','Account Number':'खाता संख्या','IFSC':'आईएफएससी',
  "Father's/Husband's Name":'पिता/पति का नाम','Date of Joining':'शामिल होने की तिथि',
  'Bank Account No.':'बैंक खाता संख्या','Meeting Date *':'बैठक तिथि *','Collect In':'में एकत्र करें',
  'Cash / Bank':'नकद / बैंक','Cash / Bank Out':'नकद / बैंक (निकासी)','Category':'श्रेणी',
  'Sanction Date':'स्वीकृति तिथि','Disbursement Date':'वितरण तिथि','Principal ₹':'मूलधन ₹',
  'Principal ₹ *':'मूलधन ₹ *','Interest Rate % p.a.':'ब्याज दर % वार्षिक','Instalments':'किस्तें',
  'Source':'स्रोत','Received Into':'में प्राप्त','Repayment Period (months)':'चुकौती अवधि (माह)',
  'Debit Account *':'डेबिट खाता *','Credit Account *':'क्रेडिट खाता *','Select Account':'खाता चुनें',
  'Select Member':'सदस्य चुनें','Role':'भूमिका','Version Label':'संस्करण लेबल',
  'Opening Cash ₹':'प्रारंभिक नकद ₹','Opening Bank ₹':'प्रारंभिक बैंक ₹','As on Date':'दिनांक तक',
  'Close Month':'माह बंद करें','Reopen Month':'माह फिर खोलें',
  'Bank Statement Balance ₹':'बैंक विवरण शेष ₹','Unpresented Cheques (−) ₹':'अप्रस्तुत चेक (−) ₹',
  'Deposits in Transit (+) ₹':'मार्ग में जमा (+) ₹','Bank Charges Not Recorded (−) ₹':'अदर्ज बैंक शुल्क (−) ₹',
  'Interest Credited Not Recorded (+) ₹':'अदर्ज जमा ब्याज (+) ₹',
  'Ask a question about using this app':'इस एप्लिकेशन के उपयोग के बारे में प्रश्न पूछें',
  // Table headers / stat labels
  'Account Head':'खाता शीर्ष','Account No.':'खाता संख्या','Action':'कार्रवाई','Amount':'राशि',
  'Attendance':'उपस्थिति','Balance':'शेष','Bank':'बैंक','Check':'जाँच','Closing Balance':'समापन शेष',
  'Credit':'क्रेडिट','Debit':'डेबिट','Details':'विवरण','Expenses':'व्यय','Father/Husband':'पिता/पति',
  'Framework Version':'ढाँचा संस्करण','Grade':'ग्रेड','Head':'शीर्ष','ID':'आईडी','Item':'मद',
  'Loan ID':'ऋण आईडी','Loan O/S':'ऋण बकाया','Month':'माह','New Loans':'नए ऋण','Next Due':'अगली देय तिथि',
  'O/S Principal':'बकाया मूलधन','Particulars':'विवरण','Payments (Cr)':'भुगतान (क्रेडिट)',
  'Period (months)':'अवधि (माह)','Principal':'मूलधन','Rate %':'दर %','Receipts (Dr)':'प्राप्तियाँ (डेबिट)',
  'Repayment':'चुकौती','Result':'परिणाम','SHG Accounting Records':'एसएचजी लेखा अभिलेख','Savings Bal.':'बचत शेष',
  'Score':'स्कोर','Total Saved':'कुल बचत','User':'उपयोगकर्ता','Voucher':'वाउचर','When':'कब','Withdrawn':'निकाली गई',
  // Badges / status words
  'Active':'सक्रिय','Inactive':'निष्क्रिय','Exited':'बाहर निकल गया','Closed':'बंद','Overdue':'बकाया',
  'Posted':'पोस्ट किया गया','Reversed':'उलटा गया','Reversal':'उलटाव','Ready':'तैयार','Error':'त्रुटि',
  'Attention Required':'ध्यान आवश्यक','Healthy':'स्वस्थ','Needs Attention':'ध्यान देने योग्य',
  'Attention Recommended':'ध्यान देने की सिफ़ारिश','Never':'कभी नहीं','Yes':'हाँ','No':'नहीं',
  'Online':'ऑनलाइन','Weekly':'साप्ताहिक','Fortnightly':'पाक्षिक','Monthly':'मासिक',
  'Monday':'सोमवार','Tuesday':'मंगलवार','Wednesday':'बुधवार','Thursday':'गुरुवार','Friday':'शुक्रवार','Saturday':'शनिवार','Sunday':'रविवार',
  'Cash':'नकद','Unnamed SHG':'अनाम एसएचजी',
  'Deposit to Bank':'बैंक में जमा करें','Conduct Meeting':'बैठक आयोजित करें','Post Meeting':'बैठक पोस्ट करें',
  'Loan O/S':'ऋण बकाया','Due Now':'अभी देय','Row Total':'पंक्ति योग','Present':'उपस्थित',
  'Total Savings':'कुल बचत','Total Principal + Interest':'कुल मूलधन + ब्याज','Total Fines':'कुल जुर्माना',
  'Total Received':'कुल प्राप्त','Principal Due':'देय मूलधन','Interest Due':'देय ब्याज','Arrears':'बकाया राशि',
  'Total Due':'कुल देय','Use in Grid':'ग्रिड में उपयोग करें','Post Deposit':'जमा पोस्ट करें',
  'Bank Account':'बैंक खाता','Deposit / Reference No.':'जमा / संदर्भ संख्या','Remarks':'टिप्पणी',
  'Deposit Date':'जमा तिथि','Confirm & Close':'पुष्टि करें व बंद करें','Run Closing Checklist':'समापन जाँच-सूची चलाएँ',
  'Meeting Summary':'बैठक सारांश','Back to Edit':'संपादन पर वापस जाएँ','Review & Post Meeting':'समीक्षा करें व बैठक पोस्ट करें',
  'Deposit Meeting Collection into Bank (optional)':'बैठक संग्रह बैंक में जमा करें (वैकल्पिक)',
  'New Loans Disbursed':'नए वितरित ऋण','Cash Collection':'नकद संग्रह','Bank Collection':'बैंक संग्रह',
  'Proposed Bank Deposit':'प्रस्तावित बैंक जमा','Net Cash Remaining':'शेष नकद','Members Present':'उपस्थित सदस्य',
  'Total Collection':'कुल संग्रह','Net Collection (after new loans & expenses)':'शुद्ध संग्रह (नए ऋण व व्यय के बाद)',
  'Principal Paid':'भुगतान मूलधन','Interest Paid':'भुगतान ब्याज','Balance Due':'शेष देय','Eligible for Closure':'बंद करने योग्य',
  'Details':'विवरण','Total Principal':'कुल मूलधन','Total Interest':'कुल ब्याज',
  'Members with Repayment Due':'चुकौती देय सदस्य','New Loan Disbursed at this Meeting (optional)':'इस बैठक में नया ऋण वितरण (वैकल्पिक)',
  'Meeting Expenses (optional)':'बैठक व्यय (वैकल्पिक)',
  'Share':'साझा करें','Bank Linkage':'बैंक लिंकेज','Bank Loan Application (CCL / Term Loan)':'बैंक ऋण आवेदन (सीसीएल / अवधि ऋण)',
  'Current Corpus':'वर्तमान कोष','Total Corpus':'कुल कोष','Notes to Accounts':'लेखों पर टिप्पणियाँ',
  'Dose-wise Eligibility (Configurable)':'खुराक-वार पात्रता (कॉन्फ़िगर करने योग्य)','Draft Application':'मसौदा आवेदन',
  'Facility Type':'सुविधा प्रकार','Dose / Cycle':'खुराक / चक्र','Amount Applied For':'आवेदित राशि',
  'Purpose / Micro Credit Plan Summary':'उद्देश्य / सूक्ष्म ऋण योजना सारांश','Generate Draft Application':'मसौदा आवेदन बनाएँ',
  'Draft Letter':'मसौदा पत्र','Application Date':'आवेदन तिथि','Bank Account':'बैंक खाता',
  'Proposed Repayment Period (months, for Term Loan)':'प्रस्तावित चुकौती अवधि (माह, अवधि ऋण हेतु)','Download (.txt)':'डाउनलोड करें (.txt)',
  'Members Savings':'सदस्य बचत','Members Loan':'सदस्य ऋण','Members Savings Register':'सदस्य बचत रजिस्टर','Members Loan Register':'सदस्य ऋण रजिस्टर',
  'UPI Account':'यूपीआई खाता','UPI Balance':'यूपीआई शेष','UPI Book':'यूपीआई बही','Cash / Bank / UPI':'नकद / बैंक / यूपीआई',
  'Transfer Between Cash / Bank / UPI':'नकद / बैंक / यूपीआई के बीच स्थानांतरण','Transfer Funds':'निधि स्थानांतरण','Post Transfer':'स्थानांतरण पोस्ट करें',
  'Revolving Fund (RF)':'परिक्रामी निधि (आरएफ)','Record RF Received':'आरएफ प्राप्ति दर्ज करें','Post RF Receipt':'आरएफ प्राप्ति पोस्ट करें',
  'Bank Loan to SHG (TL / CC)':'एसएचजी को बैंक ऋण (टीएल / सीसी)','Record Sanction':'स्वीकृति दर्ज करें',
  'Sanctioned Amount':'स्वीकृत राशि','Save Sanction':'स्वीकृति सहेजें','Drawal':'आहरण','Repay':'चुकौती करें',
  'Record Drawal / Utilisation':'आहरण / उपयोग दर्ज करें','Post Drawal':'आहरण पोस्ट करें','Record Repayment':'चुकौती दर्ज करें','Post Repayment':'चुकौती पोस्ट करें',
  'Transaction Nature':'लेन-देन प्रकृति','Expense / Purchase of Asset':'व्यय / संपत्ति क्रय','Other Income Received':'अन्य प्राप्त आय',
  'Fund Transfer (Cash/Bank/UPI)':'निधि स्थानांतरण (नकद/बैंक/यूपीआई)','Other / Advanced (any account)':'अन्य / उन्नत (कोई भी खाता)',
  'New Expense Head Name':'नया व्यय शीर्ष नाम','+ Add New Expense Head…':'+ नया व्यय शीर्ष जोड़ें…',
  'Loan-wise Repayment':'ऋण-वार चुकौती','Fill Due Amounts':'देय राशि भरें','Member Total':'सदस्य कुल',
  'Member Loan Summary':'सदस्य ऋण सारांश','Loan Register':'ऋण रजिस्टर','View Loans':'ऋण देखें',
  'Active Loans':'सक्रिय ऋण','Filter by Loan':'ऋण द्वारा फ़िल्टर करें','All Loans':'सभी ऋण',
  'Loans':'ऋण','Member-wise':'सदस्य-वार','Loan-wise':'ऋण-वार'
};


/* ---------------- State ---------------- */
let DB = null;
let ROUTE = 'dashboard';
let FLASH = null;
// Which month the Grading screen's "Panchsutra — Specific Month" picker shows. null means "the
// current calendar month". The Dashboard itself never uses this — the Dashboard always shows a
// rolling last-6-months Panchsutra view (see computePanchsutraRange()) so it never needs a picker
// and never looks like it's "stuck" on an old or empty month. A user who wants a single specific
// month (or is checking demo/sample data generated only up to some past cutoff date) switches
// months from the SHG Grading screen instead (see panchsutraMonthOptions()/updatePanchsutraMonth()).
let PANCHSUTRA_UI_YM = null;
let DEMO_MODE = false; // true only while seedDemoDataCore() is generating sample records
let SAMPLE_MODE = false; // true only while seedCompleteSampleData() is generating the deterministic, fully-filled Complete Sample Data set — a separate, independently loadable/clearable dataset from the randomised Demo Data above (see postTxn's `sample` tag and clearSampleData())
let HELP_CHAT = []; // in-memory only, not persisted — Help Assistant conversation for this session
let AI_CHAT = []; // in-memory only, not persisted — "Ask AI" (AI SHG Manager) conversation for this session
let AI_EXTERNAL_CONSENTED = false; // in-memory only, resets every session/reload — explicit consent is asked again each time External AI is (re)selected
let LAST_SAVE_ERROR = null; // in-memory only — set by saveDB() whenever persisting to this device fails (e.g. storage full); cleared the moment a save succeeds again. Shown as a persistent banner on every screen until resolved, so a failed save is never silent.
let DATA_RECOVERY_WARNING = false; // in-memory only — set once by loadDB() if saved data existed but could not be read (corrupted); the unreadable copy is preserved under a rescue key rather than discarded, and this flag drives a one-time explanation banner on the Dashboard.
let DATA_RECOVERY_KEY = null; // the actual rescue key name, shown to the user so a technician could attempt recovery from browser storage.

/* ---------------- Persistence ---------------- */
function freshDB(){
  return {
    profile:{ name:'', shgId:'', state:'', district:'', block:'', gp:'', village:'', voClf:'',
      formationDate:'', meetingDay:'Monday', meetingFrequency:'Monthly', financialYearStart:'04-01',
      president:'', secretary:'', treasurer:'', contact:'',
      banks:[] },
    members:[],
    meetings:[],
    loans:[],
    cif:[],
    revolvingFund:[],
    bankLoans:[],
    transactions:[],
    expenseCategories: DEFAULT_EXPENSE_CATS.slice(),
    closedPeriods:[],
    statementHistory:[],
    auditLog:[],
    // Cross-meeting action points / unfinished decisions — tracked purely for follow-up (never
    // posted to the ledger). Each: {id, meetingId, topic, decision, responsible, targetDate,
    // status:'Open'|'Completed', createdDate, completedDate, completedMeetingId}. migrateDB()'s
    // generic loop backfills this to [] for any DB saved before this field existed.
    actionPoints:[],
    grading:{ ruleVersion:'2026.1', history:{}, nabardHistory:[] },
    mcp:{ history:[] },
    lokosMapping: defaultLokosMapping(),
    loanDoseEligibility: defaultDoseEligibility(),
    bankRecon: { items:[], statementBalance:0, statementDate:'', history:[] },
    settings:{ currentUserName:'Bookkeeper', currentUserRole:'Bookkeeper', openingCash:0, openingBank:0, openingDate:'', language:'en',
      aiMode:'local', aiApiProvider:'', aiApiEndpoint:'', aiApiKey:'' },
    attachments:[],
    seq:1
  };
}
function defaultLokosMapping(){
  return {
    members: [{internal:'MemberID',lokos:'MemberID',mandatory:true},{internal:'Name',lokos:'Name',mandatory:true},{internal:'FatherHusband',lokos:'FatherHusbandName',mandatory:false},{internal:'Mobile',lokos:'MobileNo',mandatory:false},{internal:'Village',lokos:'Village',mandatory:false},{internal:'DOJ',lokos:'DateOfJoining',mandatory:true},{internal:'Status',lokos:'MemberStatus',mandatory:true}],
    savings: [{internal:'MemberID',lokos:'MemberID',mandatory:true},{internal:'Name',lokos:'Name',mandatory:false},{internal:'ClosingSavingsBalance',lokos:'SavingsBalance',mandatory:true}],
    loans: [{internal:'LoanID',lokos:'LoanID',mandatory:true},{internal:'MemberID',lokos:'MemberID',mandatory:true},{internal:'Member',lokos:'MemberName',mandatory:false},{internal:'Purpose',lokos:'LoanPurpose',mandatory:false},{internal:'Principal',lokos:'PrincipalAmount',mandatory:true},{internal:'InterestRate',lokos:'InterestRate',mandatory:true},{internal:'InterestMethod',lokos:'InterestMethod',mandatory:false},{internal:'Instalments',lokos:'Instalments',mandatory:false},{internal:'Frequency',lokos:'RepaymentFrequency',mandatory:false},{internal:'OutstandingPrincipal',lokos:'OutstandingPrincipal',mandatory:true},{internal:'InterestDue',lokos:'InterestDue',mandatory:false},{internal:'Status',lokos:'LoanStatus',mandatory:true},{internal:'NextDueDate',lokos:'NextDueDate',mandatory:false}],
    cif: [{internal:'CIFID',lokos:'CIFID',mandatory:true},{internal:'Date',lokos:'ReceiptDate',mandatory:true},{internal:'Source',lokos:'Source',mandatory:false},{internal:'Amount',lokos:'CIFAmount',mandatory:true},{internal:'Rate',lokos:'InterestRate',mandatory:false},{internal:'InterestMethod',lokos:'InterestMethod',mandatory:false},{internal:'PeriodMonths',lokos:'RepaymentPeriodMonths',mandatory:false},{internal:'OutstandingLiability',lokos:'OutstandingLiability',mandatory:true},{internal:'InterestPaid',lokos:'InterestPaid',mandatory:false},{internal:'Status',lokos:'Status',mandatory:true}],
    transactions: [{internal:'Date',lokos:'TransactionDate',mandatory:true},{internal:'VoucherNo',lokos:'VoucherNo',mandatory:true},{internal:'Type',lokos:'TransactionType',mandatory:false},{internal:'Debit',lokos:'DebitHead',mandatory:true},{internal:'Credit',lokos:'CreditHead',mandatory:true},{internal:'Amount',lokos:'Amount',mandatory:true},{internal:'MemberID',lokos:'MemberID',mandatory:false},{internal:'Narration',lokos:'Narration',mandatory:false}]
  };
}
// Configurable local defaults for progressive SHG-Bank credit linkage ("doses"/cycles), as
// commonly practised under DAY-NRLM SHG-Bank Linkage guidance. These figures are NOT an
// official RBI/NABARD notification embedded in this app — they are a locally editable
// starting point; verify current applicable norms with your bank and SRLM before use.
function defaultDoseEligibility(){
  // Dose-wise minimum eligibility per the SHG's own stated norm: 1st dose ₹1.5 lakh, 2nd dose
  // ₹3 lakh, 3rd dose ₹6 lakh (4th dose onwards kept sensibly higher still). This is the FLOOR —
  // calculateDoseEligibility() still takes whichever is higher of this minimum and Corpus×multiplier,
  // and the whole table stays editable in Bank Loan Application for any SHG whose bank/SRLM norms differ.
  return [
    {dose:1, label:'1st Dose (First Bank Linkage)', multiplier:6, minAmount:150000},
    {dose:2, label:'2nd Dose', multiplier:8, minAmount:300000},
    {dose:3, label:'3rd Dose', multiplier:10, minAmount:600000},
    {dose:4, label:'4th Dose Onwards', multiplier:0, minAmount:800000}
  ];
}
// Brings whatever DB object is currently loaded up to the full current shape, filling in only
// what's MISSING — never touching or discarding anything already present. Used by every path that
// can hand the app a DB object that might predate a field that exists today: the normal localStorage
// load below, AND restoreBackup() (restoring an uploaded .json file, which may be an older backup
// taken before some field — e.g. DB.auditLog, DB.revolvingFund — was introduced). Without this
// shared function, restoreBackup() only patched two or three fields by hand and crashed outright
// (e.g. "DB.auditLog.unshift is not a function") on anything older or more partial than that.
function migrateDB(){
  // Any top-level field freshDB() defines that this DB doesn't have at all gets freshDB()'s default
  // for it — a safety net that covers every field, including ones added after this function was
  // last updated, not just the handful called out individually below.
  const fresh = freshDB();
  Object.keys(fresh).forEach(key=>{ if(DB[key]===undefined) DB[key] = fresh[key]; });

  // Repair: older Demo Data created its CIF record without an id / status / terms and its receipt
  // voucher without a cifId, so the CIF screen showed "undefined" and tranche-wise figures were wrong.
  (DB.cif||[]).forEach(c=>{
    if(c.id) return;
    c.id = nextId('CIF'); c.interestMethod = c.interestMethod||'reducing'; c.frequency = c.frequency||'Monthly'; c.status = c.status||'Active';
    const t = (DB.transactions||[]).find(x=>x.type==='CIF Receipt' && !x.cifId && x.date===c.date && x.amount===c.amount);
    if(t) t.cifId = c.id;
  });
  if(!DB.grading) DB.grading={ruleVersion:'2026.1',history:{},nabardHistory:[]};
  if(!DB.grading.nabardHistory) DB.grading.nabardHistory = [];
  if(!DB.mcp) DB.mcp = {history:[]};
  if(!DB.mcp.history) DB.mcp.history = [];
  if(!DB.lokosMapping) DB.lokosMapping = defaultLokosMapping();
  if(!DB.loanDoseEligibility) DB.loanDoseEligibility = defaultDoseEligibility();
  else {
    // One-time upgrade of the dose-wise minimum-eligibility floors to the SHG's revised norm
    // (1st ₹1.5L / 2nd ₹3L / 3rd ₹6L / 4th ₹8L) — but ONLY where the saved value still exactly
    // matches the OLD built-in default, so a minAmount the user has deliberately customised in
    // Bank Loan Application is never silently overwritten.
    const OLD_DEFAULTS = {1:50000, 2:100000, 3:200000, 4:300000};
    const NEW_DEFAULTS = {1:150000, 2:300000, 3:600000, 4:800000};
    DB.loanDoseEligibility.forEach(d=>{ if(OLD_DEFAULTS[d.dose]!==undefined && d.minAmount===OLD_DEFAULTS[d.dose]) d.minAmount = NEW_DEFAULTS[d.dose]; });
  }
  if(!DB.bankRecon) DB.bankRecon = { items:[], statementBalance:0, statementDate:'', history:[] };
  if(!DB.auditLog) DB.auditLog = [];
  if(!DB.closedPeriods) DB.closedPeriods = [];
  if(!DB.expenseCategories) DB.expenseCategories = DEFAULT_EXPENSE_CATS.slice();
  if(!DB.settings) DB.settings = freshDB().settings;
  // Backfill interest rate slabs for TL/CC facilities saved before slab-wise interest existed —
  // seed a single slab from the facility's own flat `rate`, effective from its sanction date,
  // so slab-wise interest calculation works immediately without losing the rate already on file.
  (DB.bankLoans||[]).forEach(b=>{ if(!b.interestSlabs || !b.interestSlabs.length) b.interestSlabs = [{fromDate:b.sanctionDate||'1900-01-01', rate:b.rate||0}]; });
  // Backfill Gender / Relation (W/o, D/o, S/o) for members saved before these fields existed —
  // needed for the MCP's Male/Female and "D/o-W/o" columns.
  (DB.members||[]).forEach(m=>{ if(m.gender===undefined) m.gender='Female'; if(m.relation===undefined) m.relation='W/o'; });
  if(!DB.revolvingFund) DB.revolvingFund = [];
  if(!DB.bankLoans) DB.bankLoans = [];
  if(DB.settings.aiMode===undefined) DB.settings.aiMode = 'local';
  if(DB.settings.aiApiProvider===undefined) DB.settings.aiApiProvider = '';
  if(DB.settings.aiApiEndpoint===undefined) DB.settings.aiApiEndpoint = '';
  if(DB.settings.aiApiKey===undefined) DB.settings.aiApiKey = '';
  // Never let a corrupted/old value strand the app in a mode it can't actually run —
  // External AI always requires a mode flag AND a configured endpoint+key, checked together
  // by aiExternalConfigured(); an incomplete configuration simply behaves as Local.
  // Migrate CIF records saved before CIF became a proper loan sub-ledger: give any entry
  // missing an id/status/interestMethod one, without touching amounts or existing postings.
  if(DB.cif && DB.cif.length){
    DB.cif.forEach(c=>{
      if(!c.id) c.id = nextId('CIF');
      if(!c.interestMethod) c.interestMethod = 'reducing';
      if(!c.status) c.status = 'Active';
      // Backfill repayment Frequency for CIF tranches saved before frequency-aware flat/reducing
      // interest existed — every pre-existing tranche was always scheduled monthly, so 'Monthly'
      // here is a faithful description of what already happened, not a behaviour change.
      if(!c.frequency) c.frequency = 'Monthly';
    });
  }
}
function loadDB(){
  let raw = null;
  try{
    raw = localStorage.getItem(LS_KEY);
    if(raw){
      DB = JSON.parse(raw);
      migrateDB();
      return;
    }
  }catch(e){
    // Saved data existed but could not be read (corrupted JSON, a partial write, etc.) — this must
    // NEVER be silently discarded. Before starting fresh, best-effort preserve the raw unreadable
    // string under a separate rescue key so it isn't lost forever, and remember to tell the user
    // plainly what happened (a wiped SHG ledger with no explanation would be a disaster for the
    // animator) instead of quietly handing back an empty app that looks like a fresh install.
    if(raw){
      try{
        DATA_RECOVERY_KEY = LS_KEY+'_recovery_'+Date.now();
        localStorage.setItem(DATA_RECOVERY_KEY, raw);
      }catch(e2){ DATA_RECOVERY_KEY = null; }
      DATA_RECOVERY_WARNING = true;
    }
    console.error('loadDB: saved data could not be read, starting fresh', e);
  }
  DB = freshDB();
}
var PRACTICE = {on:false, saved:null};
function saveDB(){
  if(PRACTICE.on) return; // practice mode: nothing is ever written
  try{
    localStorage.setItem(LS_KEY, JSON.stringify(DB));
    LAST_SAVE_ERROR = null; // this and every future render's banner clears the moment a save succeeds again
  }catch(e){
    // Never let a failed save crash the app or silently lose data — everything just entered is
    // still sitting safely in memory and fully visible; only the copy persisted to this device
    // failed to update. Record the failure so render() can show an unmissable, persistent warning
    // until the user backs up and frees space, or storage becomes writable again — silence here is
    // exactly how an animator could lose a whole meeting's entries without ever being told.
    const full = e && (e.name==='QuotaExceededError' || e.code===22 || e.code===1014);
    LAST_SAVE_ERROR = full
      ? 'Device storage is full — this change has NOT been saved. Export a backup now (Backup & Restore), then free up space or use another device, before entering anything else.'
      : 'Could not save to this device (' + (e&&e.message||e) + '). Your entries are still on screen but will be LOST if you close this tab/app — export a backup now if possible.';
    console.error('saveDB failed', e);
  }
}
// Same as saveDB(), but throws if persistence actually failed — so a caller that must know
// whether the save genuinely survived to disk (e.g. Meeting posting, which must never tell the
// user "Posted" when it was not actually saved) can catch this and roll back in-memory changes
// instead of silently continuing as if nothing was wrong. Reuses saveDB()'s own try/catch and
// LAST_SAVE_ERROR — there is still only one real save implementation.
function saveDBOrThrow(){
  saveDB();
  if(LAST_SAVE_ERROR) throw new Error(LAST_SAVE_ERROR);
}
function nextId(prefix){ DB.seq = (DB.seq||1)+1; return prefix+'-'+String(DB.seq).padStart(5,'0'); }
function nowStamp(){ return new Date().toISOString(); }
function todayStr(){ return new Date().toISOString().slice(0,10); }

/* ---------------- Utilities ---------------- */
function rupee(n){
  n = Math.round((n||0)*100)/100;
  const neg = n<0; n=Math.abs(n);
  let parts = n.toFixed(2).split('.');
  let intPart = parts[0];
  let last3 = intPart.slice(-3);
  let rest = intPart.slice(0,-3);
  if(rest!=='') rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',';
  return (neg?'-':'') + '₹' + rest + last3 + '.' + parts[1];
}
function fmtDate(d){
  if(!d) return '';
  const dt = new Date(d+'T00:00:00');
  if(isNaN(dt)) return d;
  return String(dt.getDate()).padStart(2,'0')+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+dt.getFullYear();
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function monthKey(d){ return (d||todayStr()).slice(0,7); }
// "2026-09" -> "Sep 2026" — short human-readable month label used by the Panchsutra chart's
// period caption (Dashboard rolling window and the Grading screen's single-month picker).
function monthLabel(ym){
  const [y,m] = String(ym).split('-').map(Number);
  if(!y||!m) return ym;
  const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return (names[m-1]||ym)+' '+y;
}
function isPeriodClosed(date){ return DB.closedPeriods.includes(monthKey(date)); }
function activeMembers(){ return DB.members.filter(m=>m.status==='Active'); }
function memberName(id){ const m=DB.members.find(x=>x.id===id); return m?m.name:'—'; }
function logAudit(action, details){
  DB.auditLog.unshift({ts:nowStamp(), user:DB.settings.currentUserName, role:DB.settings.currentUserRole, action, details});
  if(DB.auditLog.length>3000) DB.auditLog.length=3000;
}
// flash() queues a message that the next render() draws at the top of #content — which works
// fine on an ordinary screen, but a form that fails validation INSIDE A MODAL (New Loan, CIF
// Receipt, Journal Voucher, Bank Loan Drawal, ...) stays open on failure (it never calls
// closeModal()) so the user can fix the entry and resubmit. #modalRoot's ".overlay" sits fixed,
// full-screen, above everything else (z-index 100) — so that queued message rendered into
// #content ends up completely hidden BEHIND the still-open modal, and FLASH is cleared the moment
// render() reads it. The result: a posting is refused (correctly — e.g. the cash-in-hand guard,
// an over-posting check, a closed-period check) but the person submitting it sees nothing happen
// at all, with no visible reason and no suggested fix — exactly the gap that let bad data (like an
// orphaned loan record left behind by a disbursement that silently failed) go unnoticed until a
// much later Data Quality Check. So an error raised while a modal is open is ALSO written directly
// into that modal, right where the user is already looking, without touching FLASH/#content or
// closing the modal — one fix here covers every current and future modal form's catch block.
function flash(type,text){
  if(type==='error' && typeof document!=='undefined' && document.body && document.body.classList.contains('modal-open')){
    const modalBox = document.querySelector('#modalRoot .modal');
    if(modalBox){
      let box = modalBox.querySelector('.modal-inline-error');
      if(!box){
        box = document.createElement('div');
        box.className = 'msg err modal-inline-error';
        box.style.marginBottom = '10px';
        const closeBtn = modalBox.querySelector('.close');
        if(closeBtn) closeBtn.insertAdjacentElement('afterend', box);
        else modalBox.insertBefore(box, modalBox.firstChild);
      }
      box.textContent = text;
    }
  }
  FLASH={type,text};
}

/* ---------------- Transaction Engine (double entry) ---------------- */
function postTxn(t){
  // t: {date, type, debit, credit, amount, memberId, loanId, narration, meetingId, category}
  // A UPI collection/payment on a normal SHG savings-account UPI ID settles directly into that
  // linked Bank account in real life — there is no separate pool of money sitting in "UPI"
  // waiting to be moved. So every NEW posting made against UPI is redirected to BANK here, with
  // the payment mode kept visible in the narration, exactly the way it would show on the bank
  // statement. This is the single point where that happens, so every entry point (meeting
  // collections, CIF/Revolving Fund receipts, loan disbursement/repayment, expenses, journal
  // vouchers) gets it automatically. The historical UPI account/ledger itself is untouched — any
  // balance already posted there before this change stays exactly as it was, and can still be
  // moved out via Transfer Funds (which passes allowLegacyUPI to bypass this redirect, since that
  // screen genuinely needs to debit/credit the UPI account to close it out).
  if(!t.allowLegacyUPI){
    if(t.debit==='UPI'){ t.debit='BANK'; t.narration = (t.narration||'') + ' (via UPI)'; }
    if(t.credit==='UPI'){ t.credit='BANK'; t.narration = (t.narration||'') + ' (via UPI)'; }
  }
  if(!t.date) throw new Error('Date is required.');
  if(isPeriodClosed(t.date)) throw new Error('Period '+monthKey(t.date)+' is closed. Reopen it in Settings to post here.');
  if(!ACCOUNTS[t.debit] && !t.debit.startsWith('EXP_')) throw new Error('Unknown debit account: '+t.debit);
  if(!ACCOUNTS[t.credit] && !t.credit.startsWith('EXP_')) throw new Error('Unknown credit account: '+t.credit);
  if(t.debit===t.credit) throw new Error('Debit and credit accounts must be different — "'+accountLabel(t.debit)+'" was selected on both sides.');
  const amt = Math.round((parseFloat(t.amount)||0)*100)/100;
  if(amt<=0) throw new Error('Amount must be greater than zero.');
  // Physical cash in hand can never go below zero — you cannot pay out currency notes you don't
  // actually have, unlike a bank account which can carry an agreed overdraft/CC limit. This is
  // the single central point every cash-reducing entry across the whole app posts through
  // (expenses, savings withdrawals, loan disbursements in cash, bank deposits of cash, journal
  // vouchers, etc.), so the check lives here rather than being repeated at each screen. A
  // reversal (t.reversalOf set) is exempt — it is a correction of an earlier entry, already
  // audit-trailed, and blocking it would leave the user unable to fix the very mistake that
  // caused the problem in the first place.
  if(t.credit==='CASH' && !t.reversalOf){
    // Validated against cash AS OF THIS TRANSACTION'S OWN DATE (ledger balance from every
    // transaction dated on or before t.date, which this one has not yet joined) — never today's
    // live total. A transaction dated 15-Sep must be checked against cash as it stood on 15-Sep,
    // so a backdated/historical posting can never bypass the cash guard by relying on cash that
    // was only collected later. This is central to postTxn(), so every module (not only Meetings)
    // gets correct historical cash validation automatically.
    const cashAvailable = accountBalance('CASH', {upToDate:t.date});
    if(Math.round((cashAvailable-amt)*100)/100 < -0.005){
      throw new Error('This would take Cash in Hand below zero as on '+t.date+' (available '+rupee(cashAvailable)+', attempting to pay out '+rupee(amt)+'). Cash in hand can never be negative — reduce the amount, route it via Bank/UPI instead if that fits, or deposit/collect more cash first.');
    }
  }
  const txn = {
    id: nextId('TXN'),
    date: t.date,
    voucherNo: t.voucherNo || nextId('V'),
    type: t.type||'Journal',
    debit: t.debit, credit: t.credit, amount: amt,
    memberId: t.memberId||'', loanId: t.loanId||'', bankLoanId: t.bankLoanId||'', cifId: t.cifId||'', meetingId: t.meetingId||'',
    narration: t.narration||'',
    createdBy: DB.settings.currentUserName, createdAt: nowStamp(),
    modifiedBy:'', modifiedAt:'',
    reversed:false, reversalOf: t.reversalOf||'',
    demo: !!DEMO_MODE, sample: !!SAMPLE_MODE
  };
  DB.transactions.push(txn);
  logAudit('POST_TXN', txn.voucherNo+' Dr '+txn.debit+' / Cr '+txn.credit+' '+rupee(amt));
  return txn;
}
function reverseTxn(id, reason){
  const orig = DB.transactions.find(x=>x.id===id);
  if(!orig) throw new Error('Transaction not found.');
  if(orig.reversed) throw new Error('Already reversed.');
  const rev = postTxn({date: todayStr(), type:'Reversal', debit:orig.credit, credit:orig.debit,
    amount:orig.amount, memberId:orig.memberId, loanId:orig.loanId, bankLoanId:orig.bankLoanId, cifId:orig.cifId, meetingId:orig.meetingId,
    narration:'Reversal of '+orig.voucherNo+(reason?(' — '+reason):''), reversalOf:orig.id});
  orig.reversed = true;
  orig.modifiedBy = DB.settings.currentUserName; orig.modifiedAt = nowStamp();
  logAudit('REVERSE_TXN', 'Reversed '+orig.voucherNo+' via '+rev.voucherNo+(reason?(' — '+reason):''));
  saveDB();
  return rev;
}
function accountType(code){
  if(code.startsWith('EXP_')) return 'expense';
  return ACCOUNTS[code] ? ACCOUNTS[code].type : 'asset';
}
function accountLabel(code){
  if(code.startsWith('EXP_')) return 'Expense: '+code.slice(4);
  return ACCOUNTS[code] ? ACCOUNTS[code].label : code;
}
// Ledger balance for an account, optionally filtered by memberId/loanId/date range
function ledgerMovement(code, opts){
  opts = opts||{};
  let dr=0, cr=0;
  for(const t of DB.transactions){
    if(opts.upToDate && t.date > opts.upToDate) continue;
    if(opts.fromDate && t.date < opts.fromDate) continue;
    if(opts.memberId && t.memberId!==opts.memberId) continue;
    if(opts.loanId && t.loanId!==opts.loanId) continue;
    if(opts.bankLoanId && t.bankLoanId!==opts.bankLoanId) continue;
    if(opts.cifId && t.cifId!==opts.cifId) continue;
    if(t.debit===code) dr += t.amount;
    if(t.credit===code) cr += t.amount;
  }
  return {dr,cr};
}
function accountBalance(code, opts){
  const {dr,cr} = ledgerMovement(code,opts);
  const type = accountType(code);
  const normalDebit = (type==='asset'||type==='expense');
  // Opening cash/bank balances are posted as real double-entry vouchers (see postOpeningBalances),
  // Debit Cash/Bank, Credit SHG Fund — so no separate adjustment is needed here. This keeps the
  // Trial Balance and Balance Sheet correct by construction rather than by a hidden add-on.
  return normalDebit ? (dr-cr) : (cr-dr);
}
// Posts (or re-posts) the SHG's opening cash/bank balances as a proper journal entry:
// Debit Cash/Bank, Credit SHG Fund/Capital — dated as given. Any previous opening-balance
// entries are reversed first (never deleted) so the audit trail stays intact.
function postOpeningBalances(cashAmt, bankAmt, date){
  date = date || todayStr();
  DB.transactions.filter(t=>t.type==='Opening Balance' && !t.reversed).forEach(t=>{
    try{ reverseTxn(t.id, 'Superseded by revised opening balance'); }catch(e){}
  });
  cashAmt = parseFloat(cashAmt)||0; bankAmt = parseFloat(bankAmt)||0;
  if(cashAmt>0) postTxn({date, type:'Opening Balance', debit:'CASH', credit:'SHG_FUND', amount:cashAmt, narration:'Opening cash balance'});
  if(bankAmt>0) postTxn({date, type:'Opening Balance', debit:'BANK', credit:'SHG_FUND', amount:bankAmt, narration:'Opening bank balance'});
  DB.settings.openingCash = cashAmt; DB.settings.openingBank = bankAmt; DB.settings.openingDate = date;
}
function allLedgerCodes(){
  const codes = Object.keys(ACCOUNTS).slice();
  const exp = new Set();
  DB.transactions.forEach(t=>{ if(t.debit.startsWith('EXP_')) exp.add(t.debit); if(t.credit.startsWith('EXP_')) exp.add(t.credit); });
  DB.expenseCategories.forEach(c=>exp.add('EXP_'+c));
  return codes.concat(Array.from(exp).sort());
}

/* ---------------- Member helpers ---------------- */
function memberSavingsBalance(id, asOfDate){ return accountBalance('MEMBER_SAVINGS', asOfDate ? {memberId:id, upToDate:asOfDate} : {memberId:id}); }
function memberLoanOutstanding(id){
  let total=0;
  DB.loans.filter(l=>l.memberId===id && l.status!=='Closed').forEach(l=>{ total += loanOutstanding(l.id).principal; });
  return total;
}
// Loan sub-ledger: principal outstanding is derived from the same double-entry ledger used
// everywhere else (Debit Member Loans on disbursement, Credit on repayment), filtered to this
// loan's transactions — so a reversed repayment nets out correctly instead of being summed
// ad hoc. This is the one place loan principal is calculated; every screen reads from here.
function loanOutstanding(loanId){
  const loan = DB.loans.find(l=>l.id===loanId);
  if(!loan) return {principal:0, interestPaid:0};
  const principal = Math.max(0, accountBalance('MEMBER_LOANS',{loanId}));
  const interestPaid = Math.max(0, accountBalance('INTEREST_INCOME',{loanId}));
  return {principal, interestPaid};
}
// Builds a transparent, instalment-wise repayment schedule for one loan: due dates, principal
// and interest due per instalment, and how much of each has actually been paid — so "loan
// outstanding" is never just a running sum, it is reconciled against a real schedule.
function generateLoanSchedule(loanId, asOfDate){
  asOfDate = asOfDate || todayStr();
  const loan = DB.loans.find(l=>l.id===loanId);
  // Defensive: a loan record missing its own required terms (principal, disbursement date)
  // cannot have a schedule computed — return empty rather than crash, and let Data Quality
  // flag the missing fields so they get corrected at the source.
  if(!loan || !loan.principal || !loan.disbursementDate || isNaN(new Date(loan.disbursementDate+'T00:00:00').getTime())) return [];
  const n = Math.max(1, loan.instalments||1);
  const method = loan.interestMethod || 'flat';
  const principalPerInst = Math.round((loan.principal/n)*100)/100;
  const freq = loan.frequency || 'Monthly';
  // Flat interest must be pro-rated by the loan's ACTUAL repayment frequency, never assumed to
  // be monthly: n instalments at a Weekly frequency span n/52 of a year, not n/12. Getting this
  // wrong understates weekly/fortnightly flat-interest loans' total interest (fewer notional
  // "months" than instalments actually collected), so periodsPerYear must be computed before,
  // and used in, totalFlatInterest — not just in the reducing-balance branch below.
  const periodsPerYear = freq==='Weekly' ? 52 : (freq==='Fortnightly' ? 26 : 12);
  const totalFlatInterest = Math.round(loan.principal*(loan.interestRate||0)/100 * (n/periodsPerYear)*100)/100;
  // Actual repayments against this loan, oldest first, split into principal and interest legs.
  // CRITICAL: only transactions dated ON OR BEFORE asOfDate count — a repayment posted after the
  // selected date (e.g. at a later meeting already entered ahead of a backdated one being reviewed
  // now) must never reduce the dues/outstanding shown for an earlier date. Without this filter a
  // historical schedule would be silently contaminated by future postings.
  const repayTx = DB.transactions.filter(t=>t.loanId===loanId && !t.reversed && !t.reversalOf && t.date<=asOfDate && t.credit==='MEMBER_LOANS').sort((a,b)=>a.date<b.date?-1:1);
  const interestTx = DB.transactions.filter(t=>t.loanId===loanId && !t.reversed && !t.reversalOf && t.date<=asOfDate && t.credit==='INTEREST_INCOME').sort((a,b)=>a.date<b.date?-1:1);
  let principalPool = repayTx.reduce((s,t)=>s+t.amount,0);
  let interestPool = interestTx.reduce((s,t)=>s+t.amount,0);
  let runningOutstanding = loan.principal;
  const schedule = [];
  for(let i=1;i<=n;i++){
    const dueDate = addPeriod(loan.disbursementDate, i, freq);
    const principalDue = (i===n) ? Math.round((loan.principal - principalPerInst*(n-1))*100)/100 : principalPerInst;
    const interestDue = method==='reducing'
      ? Math.round(runningOutstanding*(loan.interestRate||0)/100/periodsPerYear*100)/100
      : Math.round((totalFlatInterest/n)*100)/100;
    const principalPaid = Math.min(principalDue, Math.max(0,principalPool));
    const interestPaid = Math.min(interestDue, Math.max(0,interestPool));
    principalPool -= principalPaid; interestPool -= interestPaid;
    runningOutstanding = Math.max(0, runningOutstanding - principalDue);
    let status;
    const fullyPaid = principalPaid>=principalDue-0.5 && interestPaid>=interestDue-0.5;
    const partiallyPaid = (principalPaid>0 || interestPaid>0) && !fullyPaid;
    if(fullyPaid) status='Paid';
    else if(partiallyPaid) status = (dueDate<asOfDate ? 'Partially Paid (Overdue)' : 'Partially Paid');
    else status = (dueDate<asOfDate ? 'Overdue' : 'Due');
    schedule.push({inst:i, dueDate, principalDue, interestDue, totalDue:Math.round((principalDue+interestDue)*100)/100,
      principalPaid, interestPaid, balance: Math.round(((principalDue-principalPaid)+(interestDue-interestPaid))*100)/100, status});
  }
  return schedule;
}
// ---------------------------------------------------------------------------------------------
// EMI Reference Calculator (Member Loans & CIF) — FOR PLANNING/REFERENCE ONLY.
// This SHG app deliberately does NOT enforce equal-instalment EMI repayment: the actual due/paid
// ledger above (generateLoanSchedule / generateCIFSchedule) is equal-principal with interest on
// the reducing or flat basis, and members may deposit instalments as per their own convenience —
// the real posted amounts always come from actual meeting transactions, never from this plan.
// What follows is a standard, textbook EMI (equal total instalment) amortisation calculator that
// a member/animator can use purely to SEE what an equal-instalment plan would look like for
// comparison or bank-style planning. It never reads or writes DB.transactions/DB.loans/DB.cif —
// it is a pure, stateless "what-if" calculator layered on top of the real accounting engine.
function computeEMI(principal, annualRatePct, n, periodsPerYear){
  principal = Math.max(0, principal||0); n = Math.max(1, Math.round(n||1));
  const r = (annualRatePct||0)/100/(periodsPerYear||12);
  if(r<=0) return Math.round((principal/n)*100)/100;
  const factor = Math.pow(1+r, n);
  return Math.round((principal * r * factor / (factor-1))*100)/100;
}
// Builds the full equal-instalment amortisation table for reference/comparison. Rounding is
// absorbed into the FINAL instalment (same convention as the real schedule generators above) so
// the table always reconciles to exactly zero closing balance and total principal == principal.
function generateEMIReferenceSchedule(principal, annualRatePct, n, freq, startDate){
  principal = Math.max(0, principal||0); n = Math.max(1, Math.round(n||1));
  freq = freq || 'Monthly'; startDate = startDate || todayStr();
  const periodsPerYear = freq==='Weekly' ? 52 : (freq==='Fortnightly' ? 26 : 12);
  const r = (annualRatePct||0)/100/periodsPerYear;
  const emi = computeEMI(principal, annualRatePct, n, periodsPerYear);
  let balance = principal;
  const rows = [];
  for(let i=1;i<=n;i++){
    const openingBalance = balance;
    const interestComponent = Math.round(openingBalance*r*100)/100;
    let principalComponent = Math.round((emi-interestComponent)*100)/100;
    let inst = emi;
    if(i===n){ principalComponent = openingBalance; inst = Math.round((principalComponent+interestComponent)*100)/100; }
    const closingBalance = Math.max(0, Math.round((openingBalance-principalComponent)*100)/100);
    rows.push({inst:i, dueDate: addPeriod(startDate,i,freq), openingBalance, emi:inst, principalComponent, interestComponent, closingBalance});
    balance = closingBalance;
  }
  return rows;
}
// Small inline SVG stacked-bar chart (principal vs interest per instalment) — reference visual
// only, no external chart library. Two categorical series (principal / interest), both direct-
// labelled via the legend and axis so identity never depends on colour alone.
function emiReferenceChartSVG(rows){
  if(!rows.length) return '';
  const W = Math.max(360, Math.min(760, rows.length*26)), H = 190, padL=44, padB=22, padT=10;
  const plotW = W-padL-12, plotH = H-padT-padB;
  const maxInst = Math.max(...rows.map(r=>r.emi));
  const barW = Math.max(3, plotW/rows.length*0.62);
  const gap = plotW/rows.length;
  const yScale = v => plotH*(v/maxInst);
  const bars = rows.map((r,idx)=>{
    const x = padL + idx*gap + (gap-barW)/2;
    const pH = yScale(r.principalComponent), iH = yScale(r.interestComponent);
    const yTop = padT + plotH - pH - iH;
    return `<g><title>#${r.inst} — Principal ${rupee(r.principalComponent)} + Interest ${rupee(r.interestComponent)} = ${rupee(r.emi)}</title>
      <rect x="${x}" y="${padT+plotH-iH}" width="${barW}" height="${iH}" fill="#1E62A6" rx="1"/>
      <rect x="${x}" y="${yTop}" width="${barW}" height="${pH}" fill="#1B7A4C" rx="1"/>
    </g>`;
  }).join('');
  const gridY = [0,0.25,0.5,0.75,1].map(f=>{
    const y = padT + plotH - plotH*f;
    return `<line x1="${padL}" y1="${y}" x2="${W-8}" y2="${y}" stroke="#E4E9ED" stroke-width="1"/>
      <text x="${padL-6}" y="${y+3}" font-size="9" fill="#5B6B7A" text-anchor="end">${rupee(Math.round(maxInst*f))}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="EMI amortisation chart: principal and interest per instalment">
    ${gridY}${bars}
    <line x1="${padL}" y1="${padT+plotH}" x2="${W-8}" y2="${padT+plotH}" stroke="#B9C3CC" stroke-width="1"/>
  </svg>
  <div style="display:flex;gap:16px;font-size:11.5px;color:var(--muted);margin-top:4px">
    <span><span style="display:inline-block;width:10px;height:10px;background:#1B7A4C;border-radius:2px;margin-right:5px;vertical-align:-1px"></span>Principal</span>
    <span><span style="display:inline-block;width:10px;height:10px;background:#1E62A6;border-radius:2px;margin-right:5px;vertical-align:-1px"></span>Interest</span>
  </div>`;
}
function emiReferenceModalHTML(title, subtitle, principal, ratePct, n, freq, startDate){
  const rows = generateEMIReferenceSchedule(principal, ratePct, n, freq, startDate);
  const emi = rows.length ? rows[0].emi : 0;
  const totalInterest = Math.round(rows.reduce((s,r)=>s+r.interestComponent,0)*100)/100;
  const totalPayable = Math.round((principal+totalInterest)*100)/100;
  return `<button class="close" onclick="closeModal()">×</button><h3>${esc(title)}</h3>
  <div class="msg info">This is a <b>reference-only, equal-instalment (EMI) plan</b> for planning/comparison. It does not change how repayments are actually recorded — members may deposit principal and interest as per their own convenience, and the app's real schedule (Principal Due/Interest Due, tracked against actual meeting postings) remains the one used for dues, arrears and accounting.</div>
  <p class="hint">${esc(subtitle)}</p>
  <div class="grid cols3">${stat('Reference EMI / Instalment', rupee(emi))}${stat('Total Interest (Reference)', rupee(totalInterest))}${stat('Total Payable (Reference)', rupee(totalPayable))}</div>
  <div class="card" style="margin-top:10px">${emiReferenceChartSVG(rows)}</div>
  ${tbl(['#','Due Date','Opening Balance','EMI','Principal Component','Interest Component','Closing Balance'],
    rows.map(r=>[r.inst, fmtDate(r.dueDate), rightCell(rupee(r.openingBalance)), rightCell(rupee(r.emi)),
      rightCell(rupee(r.principalComponent)), rightCell(rupee(r.interestComponent)), rightCell(rupee(r.closingBalance))]))}
  <p class="hint" style="margin-top:8px">Reference plan only — not posted to any ledger. Actual dues continue to be tracked against real deposits in the Repayment Schedule.</p>`;
}
function viewLoanEMIReference(loanId){
  const loan = DB.loans.find(l=>l.id===loanId); if(!loan) return;
  openModal(emiReferenceModalHTML('EMI Reference — '+esc(memberName(loan.memberId)),
    'Loan '+loan.id+' · Principal '+rupee(loan.principal)+' · '+loan.interestRate+'% p.a. · '+loan.instalments+' '+((loan.frequency||'Monthly').toLowerCase())+' instalments (equal-EMI basis, for comparison only — this loan is actually tracked on an equal-principal '+(loan.interestMethod==='reducing'?'reducing-balance':'flat')+' basis).',
    loan.principal, loan.interestRate, loan.instalments, loan.frequency||'Monthly', loan.disbursementDate));
}
function viewCIFEMIReference(cifId){
  const c = DB.cif.find(x=>x.id===cifId); if(!c) return;
  openModal(emiReferenceModalHTML('EMI Reference — CIF '+c.id,
    'Source: '+esc(c.source)+' · Principal '+rupee(c.amount)+' · '+c.rate+'% p.a. · '+c.period+' '+((c.frequency||'Monthly').toLowerCase())+' instalments (equal-EMI basis, for comparison only — this CIF tranche is actually tracked on an equal-principal '+(c.interestMethod==='reducing'?'reducing-balance':'flat')+' basis).',
    c.amount, c.rate, c.period, c.frequency||'Monthly', c.date));
}
// Everything the Meeting module needs to know about ALL of one member's active loans, as on
// a given date (defaults to today) rather than always "as of now" — so a meeting dated
// earlier than today shows the position that actually applied on that date. A member can hold
// several independent loans at once; this returns one entry per loan, never a merged figure.
// "Due now" is the oldest unpaid/overdue instalment on that loan; "arrears" is anything
// overdue on that loan before that.
function memberDueInfos(memberId, asOfDate){
  asOfDate = asOfDate || todayStr();
  // Ledger-true relevance test (loanRelevantAsOf), never the loan's CURRENT status alone — see its
  // own comment: a loan closed today can still have been genuinely active on an earlier meeting
  // date, and a loan disbursed after asOfDate must never appear.
  return DB.loans.filter(l=>l.memberId===memberId && loanRelevantAsOf(l, asOfDate)).map(loan=>{
    const schedule = generateLoanSchedule(loan.id, asOfDate);
    const dueRows = schedule.filter(s=>s.status!=='Paid' && s.dueDate<=asOfDate);
    // "Current instalment" = the most recent instalment that has fallen due; every earlier
    // unpaid instalment is arrears. Principal and interest are kept separate all the way
    // through so "Total Principal Due" and "Total Interest Due" never get blended into one
    // opaque figure — Total Amount Due is always exactly their sum, never a separate estimate.
    const current = dueRows.length ? dueRows[dueRows.length-1] : null;
    const arrearsRows = dueRows.length>1 ? dueRows.slice(0,-1) : [];
    const arrearsPrincipal = Math.round(arrearsRows.reduce((s,r)=>s+Math.max(0,r.principalDue-r.principalPaid),0)*100)/100;
    const arrearsInterest = Math.round(arrearsRows.reduce((s,r)=>s+Math.max(0,r.interestDue-r.interestPaid),0)*100)/100;
    const arrears = Math.round((arrearsPrincipal+arrearsInterest)*100)/100;
    const principalDue = current ? Math.max(0, Math.round((current.principalDue-current.principalPaid)*100)/100) : 0;
    const interestDue = current ? Math.max(0, Math.round((current.interestDue-current.interestPaid)*100)/100) : 0;
    const totalPrincipalDue = Math.round((principalDue+arrearsPrincipal)*100)/100;
    const totalInterestDue = Math.round((interestDue+arrearsInterest)*100)/100;
    const fullySettled = schedule.every(s=>s.status==='Paid');
    return { loan, outstanding: loanOutstandingAsOf(loan.id, asOfDate),
      principalDue, interestDue, arrears, arrearsPrincipal, arrearsInterest,
      totalPrincipalDue, totalInterestDue, fullySettled,
      totalDue: Math.round((totalPrincipalDue+totalInterestDue)*100)/100 };
  });
}
// Single-loan convenience wrapper, used only where a member is already known to have at most
// one loan in context (e.g. a report cell). The Meeting module always uses memberDueInfos().
function memberDueInfo(memberId, asOfDate){ return memberDueInfos(memberId, asOfDate)[0] || null; }

/* ---------------- Central engine aliases ----------------
   Thin named wrappers only — each calls the one real implementation above, so there is
   never a second, independently-maintained copy of any calculation. */
function calculateLoanOutstanding(loanId){ return loanOutstanding(loanId); }
function calculateInterest(loanId){ return generateLoanSchedule(loanId); }
function calculateSavings(memberId){ return memberSavingsBalance(memberId); }
function calculateCIFOutstanding(){ return cifOutstanding(); }
function calculateCashBalance(){ return accountBalance('CASH'); }
// Central corpus calculation — the SHG's own internal fund base (member savings, accumulated
// surplus/Capital Fund, and CIF), used both in the Balance Sheet's Notes to Accounts and in
// the Bank Loan Application generator's eligibility calculation, so the two always agree.
// Corpus = the SHG's own/owned funds — Members Savings + Capital Fund (SHG Fund + cumulative
// surplus, which already carries fines/penalties and other receipts such as donations/grants
// posted to FINE_INCOME/OTHER_INCOME through the Income & Expenditure Account) + Revolving
// Fund. CIF, Bank Term Loan, Bank Cash Credit and Other Liabilities are BORROWED funds and are
// deliberately excluded from Corpus, even though CIF is itself re-lent to members.
// A second, independent formula — Total Assets minus Borrowings — is computed alongside it as
// a cross-check: because the ledger is double-entry (Assets = Liabilities + Capital + Surplus
// by construction), the two must always tally exactly; if they ever don't, that is itself a
// sign of a posting error worth investigating via Data Quality.
// `asOfDate` (optional) computes Corpus as it stood at the end of that date (all transactions up
// to and including it) instead of today's live figure — e.g. calculateCorpus('2026-03-31') gives
// Corpus as on 31-Mar-2026. Left out, behaviour is exactly as before (today's corpus, unfiltered).
// This is what lets calculateAverageCorpus() below compute a genuine opening/closing average for
// any period, instead of approximating with today's figure regardless of which period is asked for.
function calculateCorpus(asOfDate){
  const filt = asOfDate ? {upToDate:asOfDate} : {};
  const bal = (code) => accountBalance(code, filt);
  const savings = DB.members.reduce((s,m)=>s+memberSavingsBalance(m.id, asOfDate),0);
  const fund = bal('SHG_FUND');
  const cumulativeSurplus = incomeExpenditure('1900-01-01', asOfDate||todayStr()).surplus;
  const capitalFund = Math.round((fund+cumulativeSurplus)*100)/100;
  const revolvingFund = bal('REVOLVING_FUND');
  const cif = bal('CIF'); // kept for callers (e.g. Balance Sheet) that show CIF as its own liability line — not part of `total` below.
  // Shown for visibility only (per request) — interest earned (from bank deposits, and from
  // internal lending to members), fines/penalties, and donations are each broken out SEPARATELY
  // below, then added together into otherReceipts for the combined line — all of it is already
  // inside cumulativeSurplus/capitalFund above via the Income & Expenditure Account, so this is a
  // breakout for display only, never added a second time into `total`.
  const interestInternal = bal('INTEREST_INCOME');
  const interestBankDeposits = bal('BANK_INTEREST');
  const fineIncome = bal('FINE_INCOME');
  const donationIncome = bal('DONATION_INCOME');
  const otherIncome = bal('OTHER_INCOME');
  const otherReceipts = Math.round((fineIncome+donationIncome+otherIncome)*100)/100;
  const total = Math.round((savings+capitalFund+revolvingFund)*100)/100;

  const totalAssets = Math.round((bal('CASH')+bal('BANK')+bal('UPI')+bal('MEMBER_LOANS')+bal('OTHER_ASSETS'))*100)/100;
  const bankTL = bal('BANK_TL'), bankCC = bal('BANK_CC'), otherLiab = bal('OTHER_LIABILITIES');
  const borrowings = Math.round((cif+bankTL+bankCC+otherLiab)*100)/100;
  const totalAssetsLessBorrowings = Math.round((totalAssets-borrowings)*100)/100;

  return { asOfDate: asOfDate||todayStr(), savings, capitalFund, revolvingFund, cif, otherReceipts, fineIncome, donationIncome, otherIncome, interestInternal, interestBankDeposits, total,
    totalAssets, borrowings, bankTL, bankCC, otherLiab, totalAssetsLessBorrowings,
    tallies: Math.abs(total-totalAssetsLessBorrowings) < 0.5 };
}
// Average Group Corpus for a period — exactly (Opening Corpus + Closing Corpus) / 2, as the
// official NABARD grading proforma's "Velocity of Lending" indicator requires. Opening Corpus is
// Corpus as it stood the day BEFORE `from` (i.e. brought forward into the period — the same
// opening/closing convention already used everywhere else in this app, e.g. registerBookRows()),
// and Closing Corpus is Corpus as on `to`. Both are real historical figures computed from the
// ledger itself (never a snapshot that has to be separately retained), so this works for any
// period, past or present, the user chooses.
function calculateAverageCorpus(from, to){
  const d = new Date(from+'T00:00:00'); d.setDate(d.getDate()-1);
  const openingDate = d.toISOString().slice(0,10);
  const opening = calculateCorpus(openingDate).total;
  const closing = calculateCorpus(to).total;
  const average = Math.round(((opening+closing)/2)*100)/100;
  return { from, to, openingDate, opening, closing, average };
}
function calculateBankBalance(){ return accountBalance('BANK'); }
// Dedicated Corpus screen — calculateCorpus() is the single source of truth already used by
// the Balance Sheet's Notes to Accounts and the Bank Loan Application's eligibility (dose)
// calculation, so this screen can never show a figure that differs from those.
function viewCorpus(){
  const c = calculateCorpus();
  let html = `<div class="section-title"><h2>SHG Corpus</h2></div>`;
  html += `<div class="msg info">Corpus (the SHG's own/owned funds) is calculated automatically from existing records — it is not entered separately anywhere, and the same figure is used in the Bank Loan Application's eligibility calculation. CIF, Bank Term Loan/Cash Credit and Other Liabilities are <b>borrowed</b> funds and are excluded from Corpus, even though CIF is itself re-lent to members.</div>`;
  html += `<div class="card"><h3>Formula A — Components of Corpus</h3><div class="grid cols3">
    ${stat('Members Savings', rupee(c.savings))}
    ${stat('Capital Fund (SHG Fund + Cumulative Surplus)', rupee(c.capitalFund))}
    ${stat('Revolving Fund', rupee(c.revolvingFund))}
    ${stat('— of which Interest Earned — Bank Deposits', rupee(c.interestBankDeposits))}
    ${stat('— of which Interest Earned — Internal Lending (Member Loans)', rupee(c.interestInternal))}
    ${stat('— of which Fine/Penalty Income', rupee(c.fineIncome))}
    ${stat('— of which Donations Received', rupee(c.donationIncome))}
    ${stat('— of which Other Income (grants, membership fee, etc.)', rupee(c.otherIncome))}
    ${stat('— of which: Fines + Donations + Other Income (added together)', rupee(c.otherReceipts))}
    ${stat('Total Corpus', '<b>'+rupee(c.total)+'</b>')}
  </div>
  <p class="hint" style="margin-top:10px">Total Corpus = Members Savings + Capital Fund + Revolving Fund. Capital Fund = SHG Fund (opening capital) + cumulative surplus from the Income &amp; Expenditure Account since inception — which already includes interest earned (on internal lending to members and on the SHG's own bank deposits) and other receipts (fines/penalties, donations, grants, membership fee etc.); the lines above break those portions out for visibility only, they are not added again. Use "Record Bank Interest Credited" on the Bank Book screen to post bank-credited interest as it comes in.</p>
  </div>`;
  html += `<div class="card"><h3>Formula B — Total Assets minus Borrowings</h3><div class="grid cols3">
    ${stat('Total Assets (Cash+Bank+UPI+Loans to Members+Other Assets)', rupee(c.totalAssets))}
    ${stat('Less: Borrowings (CIF + Bank TL + Bank CC + Other Liabilities)', rupee(c.borrowings))}
    ${stat('Total Assets − Borrowings', '<b>'+rupee(c.totalAssetsLessBorrowings)+'</b>')}
  </div>
  <p class="hint" style="margin-top:6px">CIF ${rupee(c.cif)} + Bank Term Loan ${rupee(c.bankTL)} + Bank Cash Credit ${rupee(c.bankCC)} + Other Liabilities ${rupee(c.otherLiab)} = Borrowings ${rupee(c.borrowings)}.</p>
  ${c.tallies
    ? `<div class="msg ok" style="margin-top:10px">Both formulas tally: ${rupee(c.total)} = ${rupee(c.totalAssetsLessBorrowings)}. This is guaranteed by double-entry construction (Assets = Liabilities + Capital + Surplus) — if they ever differ, it signals a posting error worth checking in Data Quality.</div>`
    : `<div class="msg err" style="margin-top:10px">Formula A (${rupee(c.total)}) and Formula B (${rupee(c.totalAssetsLessBorrowings)}) do not tally — this should never happen in a correctly posted ledger. Please run Data Quality Check and Trial Balance to locate the discrepancy.</div>`}
  </div>`;
  return html;
}

/* ---------------- Rendering shell ---------------- */
const NAV = [
  {grp:'Overview'},
  {id:'dashboard', label:'Dashboard', icon:'▦'},
  {id:'profile', label:'SHG Profile', icon:'◎'},
  {grp:'AI SHG Manager'},
  {id:'aimanager', label:'AI SHG Manager', icon:'🤖'},
  {grp:'Field Operations'},
  {id:'members', label:'Members', icon:'◈'},
  {id:'meetings', label:'Meetings', icon:'◷'},
  {id:'savings', label:'Members Savings', icon:'●'},
  {id:'loans', label:'Members Loan', icon:'◐'},
  {id:'revolvingfund', label:'Revolving Fund (RF)', icon:'◒'},
  {id:'cif', label:'CIF', icon:'◑'},
  {id:'bankloan', label:'Bank Loan to SHG', icon:'🏛'},
  {id:'corpus', label:'Corpus', icon:'✪'},
  {grp:'Accounting'},
  {id:'transactions', label:'Transactions / Vouchers', icon:'≡'},
  {id:'cashbook', label:'Cash Book', icon:'▤'},
  {id:'bankbook', label:'Bank Book', icon:'▥'},
  {id:'upibook', label:'UPI Book', icon:'▦'},
  {id:'ledger', label:'General Ledger', icon:'▦'},
  {id:'trialbalance', label:'Trial Balance', icon:'⚖'},
  {id:'statements', label:'Financial Statements', icon:'▧'},
  {id:'reconciliation', label:'Bank Reconciliation', icon:'⇄'},
  {grp:'Quality & Compliance'},
  {id:'dataquality', label:'Data Quality Check', icon:'✓'},
  {id:'healthcheck', label:'Health Check', icon:'♥'},
  {id:'grading', label:'SHG Grading', icon:'★'},
  {id:'lokos', label:'LokOS Readiness & Export', icon:'⇪'},
  {grp:'Bank Linkage'},
  {id:'mcp', label:'Micro Credit Plan (MCP)', icon:'📋'},
  {id:'bankapp', label:'Bank Loan Application', icon:'🏦'},
  {id:'closing', label:'Month-End Closing', icon:'🔒'},
  {id:'audit', label:'Audit Trail', icon:'🕘'},
  {grp:'Records'},
  {id:'reports', label:'Reports', icon:'▤'},
  {id:'registers', label:'Registers (Print)', icon:'🖨'},
  {grp:'Statements'},
  {id:'monthlystatements', label:'Monthly Member Statements', icon:'✉'},
  {id:'consolidatedstatement', label:'Consolidated Monthly Statement', icon:'🧾'},
  {id:'memberstatement', label:'Member Statement', icon:'▤'},
  {id:'statementextract', label:'Statement Extract', icon:'📑'},
  {grp:'System'},
  {id:'bulkimport', label:'Bulk Data Import', icon:'📥'},
  {id:'dailyimport', label:'Daily Entries Upload', icon:'📤'},
  {grp:'SmartSakhi'},
  {id:'smarthealth', label:'Health & Early Warnings', icon:'⚠'},
  {id:'readiness', label:'Bank Loan Readiness', icon:'🏦'},
  {id:'passport', label:'Member Financial Passport', icon:'🪪'},
  {id:'notifications', label:'Notifications', icon:'🔔'},
  {id:'academy', label:'Financial Literacy Academy', icon:'🎓'},
  {grp:'Smart Tools'},
  {id:'loanhealth', label:'Loan Health 🚦', icon:'🚦'},
  {id:'passbooks', label:'WhatsApp Passbook', icon:'📱'},
  {id:'voiceentry', label:'Speak the Meeting', icon:'🎤'},
  {id:'bankpack', label:'Bank-Ready Package', icon:'🏛'},
  {id:'photos', label:'Evidence Register', icon:'🗂'},
  {id:'compare', label:'Compare Groups', icon:'📊'},
  {id:'yearreview', label:'Year in Review', icon:'🎉'},
  {id:'practice', label:'Practice Mode 🧪', icon:'🧪'},
  {id:'backup', label:'Backup & Restore', icon:'⇅'},
  {id:'settings', label:'Settings', icon:'⚙'},
  {id:'help', label:'Help & Training', icon:'?'},
  {id:'tutorials', label:'Video Tutorials', icon:'🎬'},
  {id:'helpai', label:'Help Assistant', icon:'✦'}
];
// "UPI" is offered as an entry mode on every entry screen (via paymentModeOptionsHTML()), but
// postTxn() always folds a UPI-tagged posting straight into the combined Bank balance (see
// FUND_ACCOUNTS/postTxn) rather than keeping money "in" a separate UPI account — so the UPI
// account code itself never actually holds a balance from a normal new entry. The UPI Book menu
// item is hidden in that normal case, and only reappears if this SHG's data actually has some
// legacy UPI history (a non-zero UPI balance or an old UPI-tagged transaction posted with
// allowLegacyUPI) — so nothing is ever hidden that a user might still need to see/reconcile/move out.
function hasLegacyUPIData(){
  if(Math.abs(accountBalance('UPI'))>0.5) return true;
  return DB.transactions.some(t=>!t.reversed && !t.reversalOf && (t.debit==='UPI'||t.credit==='UPI'));
}
function buildNav(){
  const ul = document.getElementById('navlist');
  if(isEasy()){ ul.innerHTML = easyNavHTML(); return; }
  const showUpiBook = hasLegacyUPIData();
  ul.innerHTML = NAV.filter(n=>n.id!=='upibook' || showUpiBook).map(n=>{
    if(n.grp) return `<li class="grp">${esc(n.grp)}</li>`;
    const isActive = ROUTE===n.id || (n.id==='meetings' && ROUTE==='meetingnew');
    return `<li><a class="${isActive?'active':''}" onclick="go('${n.id}')">${n.icon} &nbsp;<span>${esc(n.label)}</span></a></li>`;
  }).join('');
}
function go(route){ ROUTE = route; location.hash = route; closeSidebar(); render(); window.scrollTo(0,0); }
function toggleSidebar(){ const o=document.getElementById('sidebar').classList.toggle('open'); document.getElementById('sidebarScrim').classList.toggle('show'); lockPage(o); }
function lockPage(on){ try{ if(on){ LOCKY=window.scrollY||0; document.documentElement.style.overflow='hidden'; document.body.style.overflow='hidden'; document.body.style.touchAction='none'; } else { document.documentElement.style.overflow=''; document.body.style.overflow=''; document.body.style.touchAction=''; if(LOCKY) window.scrollTo(0,LOCKY); } }catch(e){} }
var LOCKY=0;
function closeSidebar(){ document.getElementById('sidebar').classList.remove('open'); document.getElementById('sidebarScrim').classList.remove('show'); lockPage(false); }

function render(){
  integrityGuard();
  applyEasyLook();
  buildNav();
  document.getElementById('topShgName').textContent = DB.profile.name || 'Unnamed SHG';
  document.getElementById('topStats').innerHTML =
    `Cash <b>${rupee(accountBalance('CASH'))}</b> &nbsp;·&nbsp; Bank <b>${rupee(accountBalance('BANK'))}</b> &nbsp;·&nbsp; ${hasLegacyUPIData()?`UPI <b>${rupee(accountBalance('UPI'))}</b> &nbsp;·&nbsp; `:''}Members <b>${activeMembers().length}</b>`;
  document.getElementById('langToggle').innerHTML = languageToggleHTML();
  const c = document.getElementById('content');
  let html = '';
  if(FLASH){ html += `<div class="msg ${FLASH.type==='error'?'err':(FLASH.type==='ok'?'ok':'info')}">${esc(FLASH.text)}</div>`; FLASH=null; }
  try{
    html += ({
      dashboard: viewDashboard, profile: viewProfile, members: viewMembers, meetings: viewMeetings, meetingnew: viewMeetings,
      savings: viewSavings, loans: viewLoans, cif: viewCIF, revolvingfund: viewRevolvingFund, corpus: viewCorpus, transactions: viewTransactions,
      cashbook: ()=>viewBook('CASH','Cash Book'), bankbook: ()=>viewBook('BANK','Bank Book'), upibook: ()=>viewBook('UPI','UPI Book'),
      ledger: viewLedger, trialbalance: viewTrialBalance, statements: viewStatements,
      reconciliation: viewReconciliation, dataquality: viewDataQuality, healthcheck: viewHealthCheck, grading: viewGrading,
      lokos: viewLokos, mcp: viewMCP, bankapp: viewBankLoanApplication, bankloan: viewBankLoanToSHG, closing: viewMonthClosing, audit: viewAudit, reports: viewReports, registers: viewRegisters, memberstatement: viewMemberStatement, monthlystatements: viewMonthlyStatements, consolidatedstatement: viewConsolidatedStatement, statementextract: viewStatementExtract,
      bulkimport: viewBulkImport, dailyimport: viewDailyEntries, loanhealth: viewLoanHealth, smarthealth: viewEarlyWarnings, readiness: viewReadiness, passport: viewPassport, notifications: viewNotifications, academy: viewAcademy, practice: viewPractice, passbooks: viewPassbooks, voiceentry: viewVoiceEntry, bankpack: viewBankPack, photos: viewPhotos, compare: viewCompare, yearreview: viewYearReview,
      backup: viewBackup, settings: viewSettings, help: viewHelp, helpai: viewHelpAI, tutorials: viewTutorials,
      aimanager: viewAIManager, aiask: viewAIAsk, aidaily: viewAIDailyReview, aidq: viewAIDataQuality,
      airecovery: viewAILoanRecovery, aimonthend: viewAIMonthEnd, aigrading: viewAIGrading,
      aibusiness: viewAIBusiness, aireports: viewAIReports, aitraining: viewAITraining
    }[ROUTE] || viewDashboard)();
  }catch(e){
    html += `<div class="msg err">Error rendering this screen: ${esc(e.message)}</div>`;
    console.error(e);
  }
  saveDB();
  if(LAST_SAVE_ERROR){
    html = `<div class="msg err" style="font-weight:600">⚠ ${esc(LAST_SAVE_ERROR)}</div>` + html;
  }
  if(DATA_RECOVERY_WARNING){
    html = `<div class="msg err"><b>Your previously saved data on this device could not be read</b> and could not be restored automatically — this app has started with a blank/fresh set of records so it stays usable. The original unreadable copy was NOT deleted${DATA_RECOVERY_KEY?(' — it is still present in this browser\'s storage under the name <code>'+esc(DATA_RECOVERY_KEY)+'</code>'):''}; a technician may be able to recover it from there. If you have a recent exported backup (.json), restore it now from Backup &amp; Restore. <button class="btn small secondary" style="margin-left:8px" onclick="DATA_RECOVERY_WARNING=false;render();">Dismiss</button></div>` + html;
  }
  // A Bank Loan (TL/CC) instalment or interest due to the bank — shown on EVERY screen, not just
  // the Dashboard, exactly like the two banners above, so it is the first thing seen whenever the
  // app is opened AND stays visible no matter which screen is being used — until the facility's
  // Next Due Date itself moves forward, which only happens when a Drawal/Repayment is actually
  // posted against it (see saveBankLoanDrawal/saveBankLoanRepayment). Nothing else dismisses it.
  const bankDueNow = bankLoanDueReminders();
  if(bankDueNow.length){
    const lines = bankDueNow.map(d=>{
      const b = d.loan;
      const facilityName = (b.type==='TL'?'Term Loan':'Cash Credit')+' '+b.id+' (A/c '+(b.loanAccountNo||'—')+')';
      const whenText = d.overdueDays>0 ? (d.overdueDays+' day(s) overdue — was due '+fmtDate(b.nextDueDate)) : ('due today, '+fmtDate(b.nextDueDate));
      return esc(facilityName)+' — '+esc(whenText);
    });
    html = `<div class="msg err" style="font-weight:600">⚠ Bank Loan/CC instalment or interest due (${bankDueNow.length}):<br>${lines.join('<br>')}<br>
      <a onclick="go('bankloan')" style="cursor:pointer;color:inherit;text-decoration:underline">Open Bank Loan to SHG →</a> to record the deposit/repayment. This message stays on every screen until it is paid and posted.</div>` + html;
  }
  // Auto Data Quality check — runs after EVERY entry (render() is called at the end of every
  // save/post action across the app), so a mismatch is caught and shown right away rather than
  // only when the user happens to open Data Quality Check on their own. Critical (red) issues are
  // banner-worthy — they are genuine accounting mismatches (negative balance, Trial Balance out,
  // an orphaned/misposted transaction) — each shown with its own concrete suggested fix, not just
  // a description of the problem. Amber "needs attention" items stay in the full Data Quality
  // Check screen so the banner never nags about non-critical gaps on every single screen.
  if(ROUTE!=='dataquality'){
    const dqNow = runDataQuality().filter(i=>i.sev==='red');
    if(dqNow.length){
      const top = dqNow.slice(0,3);
      const lines = top.map(i=>'<b>'+esc(i.text)+'</b>'+(i.fix?('<br><span style="font-weight:400">→ '+esc(i.fix)+'</span>'):''));
      html = `<div class="msg err" style="font-weight:600">⚠ Data Quality auto-check found ${dqNow.length} issue(s) needing attention:<br><br>${lines.join('<br><br>')}${dqNow.length>top.length?('<br><br>...and '+(dqNow.length-top.length)+' more.'):''}<br><br>
        <a onclick="go('dataquality')" style="cursor:pointer;color:inherit;text-decoration:underline">Open Data Quality Check →</a> for the full list with suggested fixes. This message stays until every issue is resolved.</div>` + html;
    }
  }
  c.innerHTML = practiceBannerHTML() + printLogoHTML() + html;
  applyFieldHints(c);
  translatePage();
  integrityPopupMaybe(); if(!window.__nd){ window.__nd=1; setTimeout(notifyDueOnOpen,1500); }
}
function closeModal(){ document.getElementById('modalRoot').innerHTML=''; document.body.classList.remove('modal-open'); }
// `persistent` (default false) skips the tap-outside-to-close overlay behaviour — used only for
// a confirmation screen where a careful entry (e.g. a whole meeting: savings, repayments, a new
// loan) is still sitting unposted and an accidental tap on the backdrop (very easy to do on a
// phone while scrolling a long review screen) would otherwise silently throw all of it away with
// no warning. Such a modal must be dismissed only via its own explicit buttons.
function openModal(html, persistent){
  const overlayClick = persistent ? '' : ' onclick="if(event.target===this)closeModal()"';
  document.getElementById('modalRoot').innerHTML = `<div class="overlay"${overlayClick}><div class="modal">${html}</div></div>`;
  applyFieldHints(document.getElementById('modalRoot'));
  translateNode(document.getElementById('modalRoot'));
  // Marks <body> so print CSS can show ONLY the open document (Appropriation Statement, Loan
  // Schedule, MCP, etc.) and hide the screen sitting behind it — printing a modal used to also
  // print whatever page happened to be open underneath, cluttering (and sometimes horizontally
  // overflowing) the same printout.
  document.body.classList.add('modal-open');
}

/* ---------------- Language (English / Hindi) ---------------- */
const TRANSLATIONS_PA = {"Smart Tools":"ਸਮਾਰਟ ਟੂਲਸ","SmartSakhi":"ਸਮਾਰਟਸਖੀ","Health & Early Warnings":"ਸਿਹਤ ਅਤੇ ਪੂਰਵ ਚੇਤਾਵਨੀ","Bank Loan Readiness":"ਬੈਂਕ ਕਰਜ਼ਾ ਤਿਆਰੀ","Member Financial Passport":"ਮੈਂਬਰ ਵਿੱਤੀ ਪਾਸਪੋਰਟ","Notifications":"ਸੂਚਨਾਵਾਂ","Financial Literacy Academy":"ਵਿੱਤੀ ਸਾਖਰਤਾ ਅਕੈਡਮੀ","Evidence Register":"ਪ੍ਰਮਾਣ ਰਜਿਸਟਰ","Loan Health 🚦":"ਕਰਜ਼ੇ ਦੀ ਸਿਹਤ 🚦","WhatsApp Passbook":"ਵਟਸਐਪ ਪਾਸਬੁੱਕ","Speak the Meeting":"ਬੋਲ ਕੇ ਮੀਟਿੰਗ ਭਰੋ","Bank-Ready Package":"ਬੈਂਕ ਲਈ ਤਿਆਰ ਫ਼ਾਈਲ","Photo Proof & Logo":"ਫ਼ੋਟੋ ਪ੍ਰਮਾਣ ਅਤੇ ਲੋਗੋ","Compare Groups":"ਸਮੂਹਾਂ ਦੀ ਤੁਲਨਾ","Year in Review":"ਸਾਲ ਦੀ ਝਲਕ","Daily Entries Upload":"ਰੋਜ਼ਾਨਾ ਐਂਟਰੀ ਅੱਪਲੋਡ","Bank Loan to SHG":"ਸਮੂਹ ਨੂੰ ਬੈਂਕ ਕਰਜ਼ਾ","Corpus":"ਕਾਰਪਸ (ਕੋਸ਼)","AI SHG Manager":"ਏ.ਆਈ. ਸਮੂਹ ਪ੍ਰਬੰਧਕ","Overview": "ਸੰਖੇਪ ਜਾਣਕਾਰੀ", "Field Operations": "ਖੇਤਰੀ ਕੰਮ", "Accounting": "ਲੇਖਾ-ਜੋਖਾ", "Quality & Compliance": "ਗੁਣਵੱਤਾ ਤੇ ਪਾਲਣਾ", "Records": "ਰਿਕਾਰਡ", "System": "ਸਿਸਟਮ", "Statements": "ਵਿਵਰਣ", "Monthly Member Statements": "ਮਾਸਿਕ ਮੈਂਬਰ ਵਿਵਰਣ", "Consolidated Monthly Statement": "ਇਕੱਠਾ ਮਾਸਿਕ ਵਿਵਰਣ", "Month-wise Savings & Loan Statement – Printable SHG Record": "ਮਹੀਨੇ-ਵਾਰ ਬੱਚਤ ਤੇ ਕਰਜ਼ਾ ਵਿਵਰਣ – ਛਾਪਣਯੋਗ ਸਮੂਹ ਰਿਕਾਰਡ", "Generate Monthly Statements": "ਮਾਸਿਕ ਵਿਵਰਣ ਤਿਆਰ ਕਰੋ", "Print All Members – Monthly Statements": "ਸਾਰੇ ਮੈਂਬਰਾਂ ਦੇ ਮਾਸਿਕ ਵਿਵਰਣ ਛਾਪੋ", "View Statement": "ਵਿਵਰਣ ਵੇਖੋ", "Print Statement": "ਵਿਵਰਣ ਛਾਪੋ", "Statement History": "ਵਿਵਰਣ ਦਾ ਇਤਿਹਾਸ", "Financial Year": "ਵਿੱਤੀ ਸਾਲ", "Month": "ਮਹੀਨਾ", "From Date": "ਸ਼ੁਰੂ ਦੀ ਮਿਤੀ", "To Date": "ਅੰਤਿਮ ਮਿਤੀ", "View Consolidated": "ਇਕੱਠਾ ਵਿਵਰਣ ਵੇਖੋ", "Print Consolidated": "ਇਕੱਠਾ ਵਿਵਰਣ ਛਾਪੋ", "Mark This Month as Sent": "ਇਸ ਮਹੀਨੇ ਨੂੰ ਭੇਜਿਆ ਹੋਇਆ ਦਰਜ ਕਰੋ", "Open / Regenerate": "ਖੋਲ੍ਹੋ / ਦੁਬਾਰਾ ਤਿਆਰ ਕਰੋ", "Opening Savings": "ਸ਼ੁਰੂਆਤੀ ਬੱਚਤ", "Closing Savings": "ਅੰਤਿਮ ਬੱਚਤ", "Loan O/S (closing)": "ਕਰਜ਼ਾ ਬਕਾਇਆ (ਅੰਤਿਮ)", "Overdue (closing)": "ਬਕਾਇਆ ਕਿਸ਼ਤਾਂ (ਅੰਤਿਮ)", "Statement": "ਵਿਵਰਣ", "Dashboard": "ਡੈਸ਼ਬੋਰਡ", "SHG Profile": "ਸਮੂਹ ਦਾ ਪ੍ਰੋਫਾਈਲ", "Members": "ਮੈਂਬਰ", "Meetings": "ਮੀਟਿੰਗਾਂ", "Savings": "ਬੱਚਤ", "Loans": "ਕਰਜ਼ੇ", "CIF": "ਸੀ.ਆਈ.ਐਫ਼.", "Transactions / Vouchers": "ਲੈਣ-ਦੇਣ / ਵਾਊਚਰ", "Cash Book": "ਨਕਦ ਵਹੀ", "Bank Book": "ਬੈਂਕ ਵਹੀ", "General Ledger": "ਆਮ ਖਾਤਾ ਵਹੀ", "Trial Balance": "ਤਲਪਟ (ਟ੍ਰਾਇਲ ਬੈਲੈਂਸ)", "Financial Statements": "ਵਿੱਤੀ ਵਿਵਰਣ", "Bank Reconciliation": "ਬੈਂਕ ਮਿਲਾਨ", "Data Quality Check": "ਡੇਟਾ ਗੁਣਵੱਤਾ ਜਾਂਚ", "Health Check": "ਸਿਹਤ ਜਾਂਚ", "SHG Grading": "ਸਮੂਹ ਗ੍ਰੇਡਿੰਗ", "LokOS Data Readiness & Export": "ਲੋਕਓਐਸ ਡੇਟਾ ਤਿਆਰੀ ਤੇ ਨਿਰਯਾਤ", "Audit Trail": "ਆਡਿਟ ਟ੍ਰੇਲ", "Reports": "ਰਿਪੋਰਟਾਂ", "Member Statement": "ਮੈਂਬਰ ਵਿਵਰਣ", "Backup & Restore": "ਬੈਕਅੱਪ ਤੇ ਬਹਾਲੀ", "Settings": "ਸੈਟਿੰਗਾਂ", "Help & Training": "ਸਹਾਇਤਾ ਤੇ ਸਿਖਲਾਈ", "Help Assistant": "ਸਹਾਇਕ", "Member Register": "ਮੈਂਬਰ ਰਜਿਸਟਰ", "SHG Meetings": "ਸਮੂਹ ਮੀਟਿੰਗਾਂ", "Savings Register": "ਬੱਚਤ ਰਜਿਸਟਰ", "Member Loans": "ਮੈਂਬਰ ਕਰਜ਼ੇ", "CIF Management": "ਸੀ.ਆਈ.ਐਫ਼. ਪ੍ਰਬੰਧ", "About This Application": "ਇਸ ਐਪ ਬਾਰੇ", "Get Started": "ਸ਼ੁਰੂ ਕਰੋ", "Recent Transactions": "ਤਾਜ਼ਾ ਲੈਣ-ਦੇਣ", "New Journal Voucher": "ਨਵਾਂ ਜਰਨਲ ਵਾਊਚਰ", "New Loan": "ਨਵਾਂ ਕਰਜ਼ਾ", "Record CIF Received": "ਸੀ.ਆਈ.ਐਫ਼. ਪ੍ਰਾਪਤੀ ਦਰਜ ਕਰੋ", "Bank Accounts": "ਬੈਂਕ ਖਾਤੇ", "Add Bank Account": "ਬੈਂਕ ਖਾਤਾ ਜੋੜੋ", "Opening Balances": "ਸ਼ੁਰੂਆਤੀ ਬਕਾਏ", "Expense Categories": "ਖਰਚ ਦੀਆਂ ਸ਼੍ਰੇਣੀਆਂ", "Monthly / Annual Closing": "ਮਾਸਿਕ / ਸਾਲਾਨਾ ਬੰਦ", "Grading Framework Version": "ਗ੍ਰੇਡਿੰਗ ਢਾਂਚੇ ਦਾ ਸੰਸਕਰਣ", "Current User": "ਮੌਜੂਦਾ ਵਰਤੋਂਕਾਰ", "Reset Application": "ਐਪ ਰੀਸੈੱਟ ਕਰੋ", "Restore from Backup": "ਬੈਕਅੱਪ ਤੋਂ ਬਹਾਲ ਕਰੋ", "Export Full Backup": "ਪੂਰਾ ਬੈਕਅੱਪ ਕੱਢੋ", "Backup Status": "ਬੈਕਅੱਪ ਦੀ ਸਥਿਤੀ", "Demo Data": "ਡੈਮੋ ਡੇਟਾ", "Device & Browser": "ਡਿਵਾਈਸ ਤੇ ਬ੍ਰਾਊਜ਼ਰ", "Data Quality Detail": "ਡੇਟਾ ਗੁਣਵੱਤਾ ਵੇਰਵਾ", "Data Quality Snapshot": "ਡੇਟਾ ਗੁਣਵੱਤਾ ਝਲਕ", "Sample Demo Data": "ਨਮੂਨਾ ਡੈਮੋ ਡੇਟਾ", "Conduct Meeting": "ਮੀਟਿੰਗ ਕਰੋ", "Record a Standalone Savings / Withdrawal Entry": "ਵੱਖਰੀ ਬੱਚਤ / ਨਿਕਾਸੀ ਐਂਟਰੀ ਦਰਜ ਕਰੋ", "Reconciliation vs Local Accounting Records": "ਸਥਾਨਕ ਲੇਖਾ ਰਿਕਾਰਡ ਨਾਲ ਮਿਲਾਨ", "Income & Expenditure Account": "ਆਮਦਨ ਤੇ ਖਰਚ ਖਾਤਾ", "Monthly Grading History": "ਮਹੀਨੇ-ਵਾਰ ਗ੍ਰੇਡਿੰਗ ਇਤਿਹਾਸ", "Try asking about…": "ਇਹ ਪੁੱਛ ਕੇ ਵੇਖੋ…", "Conversation": "ਗੱਲਬਾਤ", "Save": "ਸੰਭਾਲੋ", "Add": "ਜੋੜੋ", "Edit": "ਸੋਧੋ", "Cancel": "ਰੱਦ ਕਰੋ", "Remove": "ਹਟਾਓ", "Reverse": "ਉਲਟਾਓ", "Reopen": "ਮੁੜ ਖੋਲ੍ਹੋ", "Reconcile": "ਮਿਲਾਨ ਕਰੋ", "Ask": "ਪੁੱਛੋ", "Save Profile": "ਪ੍ਰੋਫਾਈਲ ਸੰਭਾਲੋ", "Save Member": "ਮੈਂਬਰ ਸੰਭਾਲੋ", "Post Meeting": "ਮੀਟਿੰਗ ਪੋਸਟ ਕਰੋ", "Post Voucher": "ਵਾਊਚਰ ਪੋਸਟ ਕਰੋ", "Post Entry": "ਐਂਟਰੀ ਪੋਸਟ ਕਰੋ", "Post CIF Receipt": "ਸੀ.ਆਈ.ਐਫ਼. ਪ੍ਰਾਪਤੀ ਪੋਸਟ ਕਰੋ", "Disburse Loan": "ਕਰਜ਼ਾ ਵੰਡੋ", "Mark Closed": "ਬੰਦ ਦਰਜ ਕਰੋ", "Close Period": "ਮਿਆਦ ਬੰਦ ਕਰੋ", "Set Up SHG Profile": "ਸਮੂਹ ਪ੍ਰੋਫਾਈਲ ਬਣਾਓ", "Add Members": "ਮੈਂਬਰ ਜੋੜੋ", "Load Sample Demo Data": "ਨਮੂਨਾ ਡੈਮੋ ਡੇਟਾ ਲੋਡ ਕਰੋ", "Clear Demo Data": "ਡੈਮੋ ਡੇਟਾ ਹਟਾਓ", "Take Backup Now": "ਹੁਣੇ ਬੈਕਅੱਪ ਲਓ", "Download Backup (.json)": "ਬੈਕਅੱਪ ਡਾਊਨਲੋਡ ਕਰੋ (.json)", "Restore from File": "ਫ਼ਾਈਲ ਤੋਂ ਬਹਾਲ ਕਰੋ", "Erase All Data": "ਸਾਰਾ ਡੇਟਾ ਮਿਟਾਓ", "Export Members CSV": "ਮੈਂਬਰਾਂ ਦੀ CSV ਕੱਢੋ", "Export Savings CSV": "ਬੱਚਤ ਦੀ CSV ਕੱਢੋ", "Export Loans CSV": "ਕਰਜ਼ਿਆਂ ਦੀ CSV ਕੱਢੋ", "Export Transactions CSV": "ਲੈਣ-ਦੇਣ ਦੀ CSV ਕੱਢੋ", "Date": "ਮਿਤੀ", "Amount ₹": "ਰਕਮ ₹", "Amount ₹ *": "ਰਕਮ ₹ *", "Name": "ਨਾਮ", "Name *": "ਨਾਮ *", "Member": "ਮੈਂਬਰ", "Member (optional)": "ਮੈਂਬਰ (ਚੋਣਵਾਂ)", "Member *": "ਮੈਂਬਰ *", "Mobile": "ਮੋਬਾਈਲ", "Village": "ਪਿੰਡ", "Status": "ਸਥਿਤੀ", "Narration": "ਵੇਰਵਾ", "Type": "ਕਿਸਮ", "Purpose": "ਮਕਸਦ", "Occupation": "ਕਿੱਤਾ", "Nominee": "ਨਾਮਜ਼ਦ", "President": "ਪ੍ਰਧਾਨ", "Secretary": "ਸਕੱਤਰ", "Treasurer / Bookkeeper": "ਖ਼ਜ਼ਾਨਚੀ / ਹਿਸਾਬ-ਕਿਤਾਬ ਰੱਖਣ ਵਾਲਾ", "Contact Details": "ਸੰਪਰਕ ਵੇਰਵਾ", "State": "ਰਾਜ", "District": "ਜ਼ਿਲ੍ਹਾ", "Block": "ਬਲਾਕ", "Gram Panchayat": "ਗ੍ਰਾਮ ਪੰਚਾਇਤ", "VO / CLF": "ਗ੍ਰਾਮ ਸੰਗਠਨ / ਕਲੱਸਟਰ ਫੈਡਰੇਸ਼ਨ", "Formation Date": "ਸਥਾਪਨਾ ਦੀ ਮਿਤੀ", "Meeting Day": "ਮੀਟਿੰਗ ਦਾ ਦਿਨ", "Meeting Frequency": "ਮੀਟਿੰਗ ਦੀ ਗਿਣਤੀ", "SHG ID": "ਸਮੂਹ ਆਈ.ਡੀ.", "SHG Name *": "ਸਮੂਹ ਦਾ ਨਾਮ *", "Financial Year Start (MM-DD)": "ਵਿੱਤੀ ਸਾਲ ਦੀ ਸ਼ੁਰੂਆਤ (ਮਹੀਨਾ-ਦਿਨ)", "Bank Name": "ਬੈਂਕ ਦਾ ਨਾਮ", "Branch": "ਸ਼ਾਖਾ", "Account Number": "ਖਾਤਾ ਨੰਬਰ", "IFSC": "ਆਈ.ਐਫ਼.ਐਸ.ਸੀ.", "Date of Joining": "ਸ਼ਾਮਲ ਹੋਣ ਦੀ ਮਿਤੀ", "Bank Account No.": "ਬੈਂਕ ਖਾਤਾ ਨੰ.", "Meeting Date *": "ਮੀਟਿੰਗ ਦੀ ਮਿਤੀ *", "Collect In": "ਇਸ ਵਿੱਚ ਇਕੱਠਾ ਕਰੋ", "Cash / Bank": "ਨਕਦ / ਬੈਂਕ", "Cash / Bank Out": "ਨਕਦ / ਬੈਂਕ ਤੋਂ ਅਦਾਇਗੀ", "Category": "ਸ਼੍ਰੇਣੀ", "Sanction Date": "ਮਨਜ਼ੂਰੀ ਦੀ ਮਿਤੀ", "Disbursement Date": "ਵੰਡ ਦੀ ਮਿਤੀ", "Principal ₹": "ਮੂਲ ਰਕਮ ₹", "Principal ₹ *": "ਮੂਲ ਰਕਮ ₹ *", "Interest Rate % p.a.": "ਵਿਆਜ ਦਰ % ਸਾਲਾਨਾ", "Instalments": "ਕਿਸ਼ਤਾਂ", "Source": "ਸਰੋਤ", "Received Into": "ਇਸ ਵਿੱਚ ਪ੍ਰਾਪਤ", "Repayment Period (months)": "ਮੁੜ-ਅਦਾਇਗੀ ਦੀ ਮਿਆਦ (ਮਹੀਨੇ)", "Debit Account *": "ਡੈਬਿਟ ਖਾਤਾ *", "Credit Account *": "ਕ੍ਰੈਡਿਟ ਖਾਤਾ *", "Select Account": "ਖਾਤਾ ਚੁਣੋ", "Select Member": "ਮੈਂਬਰ ਚੁਣੋ", "Role": "ਭੂਮਿਕਾ", "Version Label": "ਸੰਸਕਰਣ ਲੇਬਲ", "Opening Cash ₹": "ਸ਼ੁਰੂਆਤੀ ਨਕਦ ₹", "Opening Bank ₹": "ਸ਼ੁਰੂਆਤੀ ਬੈਂਕ ₹", "As on Date": "ਇਸ ਮਿਤੀ ਤੱਕ", "Close Month": "ਮਹੀਨਾ ਬੰਦ ਕਰੋ", "Reopen Month": "ਮਹੀਨਾ ਮੁੜ ਖੋਲ੍ਹੋ", "Bank Statement Balance ₹": "ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਦਾ ਬਕਾਇਆ ₹", "Unpresented Cheques (−) ₹": "ਅਣ-ਭੁਗਤਾਨੇ ਚੈੱਕ (−) ₹", "Deposits in Transit (+) ₹": "ਰਸਤੇ ਵਿੱਚ ਜਮ੍ਹਾਂ (+) ₹", "Bank Charges Not Recorded (−) ₹": "ਦਰਜ ਨਾ ਹੋਏ ਬੈਂਕ ਖਰਚੇ (−) ₹", "Interest Credited Not Recorded (+) ₹": "ਦਰਜ ਨਾ ਹੋਇਆ ਜਮ੍ਹਾਂ ਹੋਇਆ ਵਿਆਜ (+) ₹", "Ask a question about using this app": "ਇਸ ਐਪ ਦੀ ਵਰਤੋਂ ਬਾਰੇ ਸਵਾਲ ਪੁੱਛੋ", "Account Head": "ਖਾਤਾ ਸਿਰਲੇਖ", "Account No.": "ਖਾਤਾ ਨੰ.", "Action": "ਕਾਰਵਾਈ", "Amount": "ਰਕਮ", "Attendance": "ਹਾਜ਼ਰੀ", "Balance": "ਬਕਾਇਆ", "Bank": "ਬੈਂਕ", "Check": "ਜਾਂਚ", "Closing Balance": "ਅੰਤਿਮ ਬਕਾਇਆ", "Credit": "ਕ੍ਰੈਡਿਟ", "Debit": "ਡੈਬਿਟ", "Details": "ਵੇਰਵੇ", "Expenses": "ਖਰਚੇ", "Father/Husband": "ਪਿਤਾ/ਪਤੀ", "Framework Version": "ਢਾਂਚੇ ਦਾ ਸੰਸਕਰਣ", "Grade": "ਗ੍ਰੇਡ", "Head": "ਸਿਰਲੇਖ", "ID": "ਆਈ.ਡੀ.", "Item": "ਮੱਦ", "Loan ID": "ਕਰਜ਼ਾ ਆਈ.ਡੀ.", "Loan O/S": "ਕਰਜ਼ਾ ਬਕਾਇਆ", "New Loans": "ਨਵੇਂ ਕਰਜ਼ੇ", "Next Due": "ਅਗਲੀ ਕਿਸ਼ਤ", "O/S Principal": "ਬਕਾਇਆ ਮੂਲ ਰਕਮ", "Particulars": "ਵੇਰਵਾ", "Payments (Cr)": "ਅਦਾਇਗੀਆਂ (ਕ੍ਰੈਡਿਟ)", "Period (months)": "ਮਿਆਦ (ਮਹੀਨੇ)", "Principal": "ਮੂਲ ਰਕਮ", "Rate %": "ਦਰ %", "Receipts (Dr)": "ਪ੍ਰਾਪਤੀਆਂ (ਡੈਬਿਟ)", "Repayment": "ਮੁੜ-ਅਦਾਇਗੀ", "Result": "ਨਤੀਜਾ", "SHG Accounting Records": "ਸਮੂਹ ਦੇ ਲੇਖਾ ਰਿਕਾਰਡ", "Savings Bal.": "ਬੱਚਤ ਬਕਾਇਆ", "Score": "ਅੰਕ", "Total Saved": "ਕੁੱਲ ਬੱਚਤ", "User": "ਵਰਤੋਂਕਾਰ", "Voucher": "ਵਾਊਚਰ", "When": "ਕਦੋਂ", "Withdrawn": "ਨਿਕਾਸੀ", "Active": "ਚਾਲੂ", "Inactive": "ਗ਼ੈਰ-ਸਰਗਰਮ", "Exited": "ਬਾਹਰ ਹੋਇਆ", "Closed": "ਬੰਦ", "Overdue": "ਮਿਆਦ ਲੰਘੀ", "Posted": "ਪੋਸਟ ਹੋਇਆ", "Reversed": "ਉਲਟਾਇਆ ਗਿਆ", "Reversal": "ਉਲਟਾਅ", "Ready": "ਤਿਆਰ", "Error": "ਗ਼ਲਤੀ", "Attention Required": "ਧਿਆਨ ਦੀ ਲੋੜ", "Healthy": "ਠੀਕ", "Needs Attention": "ਧਿਆਨ ਦੀ ਲੋੜ ਹੈ", "Attention Recommended": "ਧਿਆਨ ਦੇਣ ਦੀ ਸਿਫ਼ਾਰਸ਼", "Never": "ਕਦੇ ਨਹੀਂ", "Yes": "ਹਾਂ", "No": "ਨਹੀਂ", "Online": "ਆਨਲਾਈਨ", "Weekly": "ਹਫ਼ਤਾਵਾਰੀ", "Fortnightly": "ਪੰਦਰਵਾੜਾ", "Monthly": "ਮਹੀਨਾਵਾਰ", "Monday": "ਸੋਮਵਾਰ", "Tuesday": "ਮੰਗਲਵਾਰ", "Wednesday": "ਬੁੱਧਵਾਰ", "Thursday": "ਵੀਰਵਾਰ", "Friday": "ਸ਼ੁੱਕਰਵਾਰ", "Saturday": "ਸ਼ਨੀਵਾਰ", "Sunday": "ਐਤਵਾਰ", "Cash": "ਨਕਦ", "Unnamed SHG": "ਬਿਨਾਂ ਨਾਮ ਦਾ ਸਮੂਹ", "Deposit to Bank": "ਬੈਂਕ ਵਿੱਚ ਜਮ੍ਹਾਂ", "Due Now": "ਹੁਣ ਦੇਣਯੋਗ", "Row Total": "ਕਤਾਰ ਦਾ ਕੁੱਲ", "Present": "ਹਾਜ਼ਰ", "Total Savings": "ਕੁੱਲ ਬੱਚਤ", "Total Principal + Interest": "ਕੁੱਲ ਮੂਲ + ਵਿਆਜ", "Total Fines": "ਕੁੱਲ ਜੁਰਮਾਨੇ", "Total Received": "ਕੁੱਲ ਪ੍ਰਾਪਤ", "Principal Due": "ਦੇਣਯੋਗ ਮੂਲ ਰਕਮ", "Interest Due": "ਦੇਣਯੋਗ ਵਿਆਜ", "Arrears": "ਬਕਾਇਆ ਰਕਮ", "Total Due": "ਕੁੱਲ ਦੇਣਯੋਗ", "Use in Grid": "ਗ੍ਰਿੱਡ ਵਿੱਚ ਵਰਤੋ", "Post Deposit": "ਜਮ੍ਹਾਂ ਪੋਸਟ ਕਰੋ", "Bank Account": "ਬੈਂਕ ਖਾਤਾ", "Deposit / Reference No.": "ਜਮ੍ਹਾਂ / ਹਵਾਲਾ ਨੰ.", "Remarks": "ਟਿੱਪਣੀਆਂ", "Deposit Date": "ਜਮ੍ਹਾਂ ਦੀ ਮਿਤੀ", "Confirm & Close": "ਪੁਸ਼ਟੀ ਕਰੋ ਤੇ ਬੰਦ ਕਰੋ", "Run Closing Checklist": "ਬੰਦ ਕਰਨ ਦੀ ਜਾਂਚ ਚਲਾਓ", "Meeting Summary": "ਮੀਟਿੰਗ ਦਾ ਸਾਰ", "Back to Edit": "ਸੋਧ ਤੇ ਵਾਪਸ ਜਾਓ", "Review & Post Meeting": "ਮੀਟਿੰਗ ਦੀ ਸਮੀਖਿਆ ਕਰੋ ਤੇ ਪੋਸਟ ਕਰੋ", "Deposit Meeting Collection into Bank (optional)": "ਮੀਟਿੰਗ ਦੀ ਉਗਰਾਹੀ ਬੈਂਕ ਵਿੱਚ ਜਮ੍ਹਾਂ ਕਰੋ (ਚੋਣਵਾਂ)", "New Loans Disbursed": "ਵੰਡੇ ਗਏ ਨਵੇਂ ਕਰਜ਼ੇ", "Cash Collection": "ਨਕਦ ਉਗਰਾਹੀ", "Bank Collection": "ਬੈਂਕ ਉਗਰਾਹੀ", "Proposed Bank Deposit": "ਪ੍ਰਸਤਾਵਿਤ ਬੈਂਕ ਜਮ੍ਹਾਂ", "Net Cash Remaining": "ਬਾਕੀ ਸ਼ੁੱਧ ਨਕਦ", "Members Present": "ਹਾਜ਼ਰ ਮੈਂਬਰ", "Total Collection": "ਕੁੱਲ ਉਗਰਾਹੀ", "Net Collection (after new loans & expenses)": "ਸ਼ੁੱਧ ਉਗਰਾਹੀ (ਨਵੇਂ ਕਰਜ਼ਿਆਂ ਤੇ ਖਰਚਿਆਂ ਤੋਂ ਬਾਅਦ)", "Principal Paid": "ਅਦਾ ਕੀਤੀ ਮੂਲ ਰਕਮ", "Interest Paid": "ਅਦਾ ਕੀਤਾ ਵਿਆਜ", "Balance Due": "ਬਕਾਇਆ ਰਕਮ", "Eligible for Closure": "ਬੰਦ ਕਰਨ ਯੋਗ", "Total Principal": "ਕੁੱਲ ਮੂਲ ਰਕਮ", "Total Interest": "ਕੁੱਲ ਵਿਆਜ", "Members with Repayment Due": "ਅਦਾਇਗੀ ਵਾਲੇ ਮੈਂਬਰ", "New Loan Disbursed at this Meeting (optional)": "ਇਸ ਮੀਟਿੰਗ ਵਿੱਚ ਵੰਡਿਆ ਨਵਾਂ ਕਰਜ਼ਾ (ਚੋਣਵਾਂ)", "Meeting Expenses (optional)": "ਮੀਟਿੰਗ ਦੇ ਖਰਚੇ (ਚੋਣਵੇਂ)", "Share": "ਸਾਂਝਾ ਕਰੋ", "Bank Linkage": "ਬੈਂਕ ਲਿੰਕੇਜ", "Bank Loan Application (CCL / Term Loan)": "ਬੈਂਕ ਕਰਜ਼ਾ ਅਰਜ਼ੀ (ਸੀ.ਸੀ.ਐਲ. / ਮਿਆਦੀ ਕਰਜ਼ਾ)", "Current Corpus": "ਮੌਜੂਦਾ ਕੋਸ਼", "Total Corpus": "ਕੁੱਲ ਕੋਸ਼", "Notes to Accounts": "ਖਾਤਿਆਂ ਦੇ ਨੋਟ", "Dose-wise Eligibility (Configurable)": "ਡੋਜ਼-ਵਾਰ ਯੋਗਤਾ (ਸੰਰਚਨਾਯੋਗ)", "Draft Application": "ਅਰਜ਼ੀ ਦਾ ਖਰੜਾ", "Facility Type": "ਸਹੂਲਤ ਦੀ ਕਿਸਮ", "Dose / Cycle": "ਡੋਜ਼ / ਚੱਕਰ", "Amount Applied For": "ਮੰਗੀ ਗਈ ਰਕਮ", "Purpose / Micro Credit Plan Summary": "ਮਕਸਦ / ਸੂਖਮ ਕਰਜ਼ਾ ਯੋਜਨਾ ਦਾ ਸਾਰ", "Generate Draft Application": "ਅਰਜ਼ੀ ਦਾ ਖਰੜਾ ਬਣਾਓ", "Draft Letter": "ਖਰੜਾ ਪੱਤਰ", "Application Date": "ਅਰਜ਼ੀ ਦੀ ਮਿਤੀ", "Proposed Repayment Period (months, for Term Loan)": "ਪ੍ਰਸਤਾਵਿਤ ਮੁੜ-ਅਦਾਇਗੀ ਮਿਆਦ (ਮਹੀਨੇ, ਮਿਆਦੀ ਕਰਜ਼ੇ ਲਈ)", "Download (.txt)": "ਡਾਊਨਲੋਡ ਕਰੋ (.txt)", "Members Savings": "ਮੈਂਬਰਾਂ ਦੀ ਬੱਚਤ", "Members Loan": "ਮੈਂਬਰਾਂ ਦਾ ਕਰਜ਼ਾ", "Members Savings Register": "ਮੈਂਬਰਾਂ ਦਾ ਬੱਚਤ ਰਜਿਸਟਰ", "Members Loan Register": "ਮੈਂਬਰਾਂ ਦਾ ਕਰਜ਼ਾ ਰਜਿਸਟਰ", "UPI Account": "ਯੂ.ਪੀ.ਆਈ. ਖਾਤਾ", "UPI Balance": "ਯੂ.ਪੀ.ਆਈ. ਬਕਾਇਆ", "UPI Book": "ਯੂ.ਪੀ.ਆਈ. ਵਹੀ", "Cash / Bank / UPI": "ਨਕਦ / ਬੈਂਕ / ਯੂ.ਪੀ.ਆਈ.", "Transfer Between Cash / Bank / UPI": "ਨਕਦ / ਬੈਂਕ / ਯੂ.ਪੀ.ਆਈ. ਵਿਚਕਾਰ ਤਬਾਦਲਾ", "Transfer Funds": "ਰਕਮ ਤਬਦੀਲ ਕਰੋ", "Post Transfer": "ਤਬਾਦਲਾ ਪੋਸਟ ਕਰੋ", "Revolving Fund (RF)": "ਘੁੰਮਦਾ ਫੰਡ (ਆਰ.ਐਫ਼.)", "Record RF Received": "ਆਰ.ਐਫ਼. ਪ੍ਰਾਪਤੀ ਦਰਜ ਕਰੋ", "Post RF Receipt": "ਆਰ.ਐਫ਼. ਪ੍ਰਾਪਤੀ ਪੋਸਟ ਕਰੋ", "Bank Loan to SHG (TL / CC)": "ਸਮੂਹ ਨੂੰ ਬੈਂਕ ਕਰਜ਼ਾ (ਟੀ.ਐਲ. / ਸੀ.ਸੀ.)", "Record Sanction": "ਮਨਜ਼ੂਰੀ ਦਰਜ ਕਰੋ", "Sanctioned Amount": "ਮਨਜ਼ੂਰ ਰਕਮ", "Save Sanction": "ਮਨਜ਼ੂਰੀ ਸੰਭਾਲੋ", "Drawal": "ਨਿਕਾਸੀ", "Repay": "ਮੁੜ-ਅਦਾ ਕਰੋ", "Record Drawal / Utilisation": "ਨਿਕਾਸੀ / ਵਰਤੋਂ ਦਰਜ ਕਰੋ", "Post Drawal": "ਨਿਕਾਸੀ ਪੋਸਟ ਕਰੋ", "Record Repayment": "ਮੁੜ-ਅਦਾਇਗੀ ਦਰਜ ਕਰੋ", "Post Repayment": "ਮੁੜ-ਅਦਾਇਗੀ ਪੋਸਟ ਕਰੋ", "Transaction Nature": "ਲੈਣ-ਦੇਣ ਦੀ ਕਿਸਮ", "Expense / Purchase of Asset": "ਖਰਚਾ / ਜਾਇਦਾਦ ਦੀ ਖ਼ਰੀਦ", "Other Income Received": "ਹੋਰ ਆਮਦਨ ਪ੍ਰਾਪਤ", "Fund Transfer (Cash/Bank/UPI)": "ਰਕਮ ਤਬਾਦਲਾ (ਨਕਦ/ਬੈਂਕ/ਯੂ.ਪੀ.ਆਈ.)", "Other / Advanced (any account)": "ਹੋਰ / ਅਗਾਊਂ (ਕੋਈ ਵੀ ਖਾਤਾ)", "New Expense Head Name": "ਨਵੇਂ ਖਰਚੇ ਦੀ ਮੱਦ ਦਾ ਨਾਮ", "+ Add New Expense Head…": "+ ਨਵੀਂ ਖਰਚਾ ਮੱਦ ਜੋੜੋ…", "Loan-wise Repayment": "ਕਰਜ਼ੇ-ਵਾਰ ਮੁੜ-ਅਦਾਇਗੀ", "Fill Due Amounts": "ਦੇਣਯੋਗ ਰਕਮਾਂ ਭਰੋ", "Member Total": "ਮੈਂਬਰ ਦਾ ਕੁੱਲ", "Member Loan Summary": "ਮੈਂਬਰ ਕਰਜ਼ਾ ਸਾਰ", "Loan Register": "ਕਰਜ਼ਾ ਰਜਿਸਟਰ", "View Loans": "ਕਰਜ਼ੇ ਵੇਖੋ", "Active Loans": "ਚਾਲੂ ਕਰਜ਼ੇ", "Filter by Loan": "ਕਰਜ਼ੇ ਮੁਤਾਬਕ ਛਾਂਟੋ", "All Loans": "ਸਾਰੇ ਕਰਜ਼ੇ", "Member-wise": "ਮੈਂਬਰ-ਵਾਰ", "Loan-wise": "ਕਰਜ਼ਾ-ਵਾਰ", "Video Tutorials": "ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ"};
function languageToggleHTML(){
  const lang = curLang();
  const b=(c,t)=>`<button class="btn small ${lang===c?'':'secondary'}" style="padding:4px 10px" onclick="setLanguage('${c}')">${t}</button>`;
  return b('en','EN')+' '+b('hi','हिं')+' '+b('pa','ਪੰ');
}
function setLanguage(lang){ DB.settings.language = lang; saveDB(); render(); }
function langDict(){ const l=curLang(); return l==='hi' ? TRANSLATIONS : (l==='pa' ? TRANSLATIONS_PA : null); }
function translatePage(){
  if(!langDict()) return;
  translateNode(document.getElementById('sidebar'));
  translateNode(document.getElementById('topbar'));
  translateNode(document.getElementById('content'));
}
function translateNode(root){
  const D = langDict();
  if(!root || !D) return;
  root.querySelectorAll('[placeholder]').forEach(el=>{
    const key = (el.getAttribute('placeholder')||'').trim();
    if(D[key]) el.setAttribute('placeholder', D[key]);
  });
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  let n;
  while(n = walker.nextNode()) nodes.push(n);
  nodes.forEach(node=>{
    const trimmed = node.nodeValue.trim();
    if(!trimmed) return;
    if(Object.prototype.hasOwnProperty.call(D,trimmed)) node.nodeValue = node.nodeValue.replace(trimmed, D[trimmed]);
  });
}

/* ============================================================ LANGUAGES (EN / हिं / ਪੰ), FIELD HINTS, VIDEO TUTORIALS
   Presentation-only layer: nothing here reads or writes accounting data. Hints are injected under
   form fields after render; the tutorial player only navigates and displays text. */
function curLang(){ const l = DB.settings.language; return (l==='hi'||l==='pa') ? l : 'en'; }
function T3(en, hi, pa){ const l = curLang(); return l==='hi' ? (hi||en) : (l==='pa' ? (pa||en) : en); }
function pick3(arr){ return T3(arr[0], arr[1], arr[2]); }

/* ---- Field hints: [English, Hindi, Punjabi]. Key = "formFunction.fieldName" (specific) or "fieldName" (generic). ---- */
const FIELD_HINTS = {
  'saveProfile.name':['Official SHG name as written on the bank passbook. Example: Saraswati Mahila SHG','बैंक पासबुक में लिखा समूह का आधिकारिक नाम। उदाहरण: सरस्वती महिला एसएचजी','ਬੈਂਕ ਪਾਸਬੁੱਕ ਵਿੱਚ ਲਿਖਿਆ ਸਮੂਹ ਦਾ ਅਧਿਕਾਰਤ ਨਾਮ। ਉਦਾਹਰਣ: ਸਰਸਵਤੀ ਮਹਿਲਾ ਸਮੂਹ'],
  'saveProfile.shgId':['SHG code given by the VO/Block or shown in LokOS. Leave blank if not yet issued.','वीओ/ब्लॉक द्वारा दिया गया या लोकओएस में दिखने वाला कोड। न मिला हो तो खाली छोड़ें।','ਗ੍ਰਾਮ ਸੰਗਠਨ/ਬਲਾਕ ਵੱਲੋਂ ਦਿੱਤਾ ਜਾਂ ਲੋਕਓਐਸ ਵਿੱਚ ਦਿਸਦਾ ਕੋਡ। ਨਾ ਮਿਲਿਆ ਹੋਵੇ ਤਾਂ ਖਾਲੀ ਛੱਡੋ।'],
  'saveProfile.state':['Example: Haryana','उदाहरण: हरियाणा','ਉਦਾਹਰਣ: ਹਰਿਆਣਾ'],
  'saveProfile.district':['Example: Gurugram','उदाहरण: गुरुग्राम','ਉਦਾਹਰਣ: ਗੁਰੂਗ੍ਰਾਮ'],
  'saveProfile.block':['Example: Sohna','उदाहरण: सोहना','ਉਦਾਹਰਣ: ਸੋਹਨਾ'],
  'saveProfile.gp':['Gram Panchayat name. Example: Rampur','ग्राम पंचायत का नाम। उदाहरण: रामपुर','ਗ੍ਰਾਮ ਪੰਚਾਇਤ ਦਾ ਨਾਮ। ਉਦਾਹਰਣ: ਰਾਮਪੁਰ'],
  'saveProfile.village':['Village where the group meets. Example: Rampur','जहाँ समूह बैठक करता है वह गाँव। उदाहरण: रामपुर','ਜਿੱਥੇ ਸਮੂਹ ਮੀਟਿੰਗ ਕਰਦਾ ਹੈ ਉਹ ਪਿੰਡ। ਉਦਾਹਰਣ: ਰਾਮਪੁਰ'],
  'saveProfile.voClf':['Name of the Village Organisation / Cluster Federation your SHG belongs to.','आपका समूह जिस ग्राम संगठन / क्लस्टर फेडरेशन से जुड़ा है उसका नाम।','ਤੁਹਾਡਾ ਸਮੂਹ ਜਿਸ ਗ੍ਰਾਮ ਸੰਗਠਨ / ਕਲੱਸਟਰ ਫੈਡਰੇਸ਼ਨ ਨਾਲ ਜੁੜਿਆ ਹੈ ਉਸ ਦਾ ਨਾਮ।'],
  'saveProfile.formationDate':['Date the group was formed (its first meeting) — not today\'s date.','समूह बनने (पहली बैठक) की तारीख — आज की तारीख नहीं।','ਸਮੂਹ ਬਣਨ (ਪਹਿਲੀ ਮੀਟਿੰਗ) ਦੀ ਮਿਤੀ — ਅੱਜ ਦੀ ਮਿਤੀ ਨਹੀਂ।'],
  'saveProfile.meetingDay':['Day of the week when the group normally meets.','सप्ताह का वह दिन जब समूह सामान्यतः बैठक करता है।','ਹਫ਼ਤੇ ਦਾ ਉਹ ਦਿਨ ਜਦੋਂ ਸਮੂਹ ਆਮ ਤੌਰ ਤੇ ਮੀਟਿੰਗ ਕਰਦਾ ਹੈ।'],
  'saveProfile.meetingFrequency':['How often you meet — Weekly, Fortnightly or Monthly. Grading uses this.','बैठक कितनी बार होती है — साप्ताहिक, पाक्षिक या मासिक। ग्रेडिंग इसी पर आधारित है।','ਮੀਟਿੰਗ ਕਿੰਨੀ ਵਾਰ ਹੁੰਦੀ ਹੈ — ਹਫ਼ਤਾਵਾਰੀ, ਪੰਦਰਵਾੜਾ ਜਾਂ ਮਹੀਨਾਵਾਰ। ਗ੍ਰੇਡਿੰਗ ਇਸ ਤੇ ਅਧਾਰਿਤ ਹੈ।'],
  'saveProfile.compulsorySavingAmount':['Fixed amount each member saves at every meeting. Example: 100 or 200','हर बैठक में प्रत्येक सदस्य द्वारा जमा की जाने वाली तय राशि। उदाहरण: 100 या 200','ਹਰ ਮੀਟਿੰਗ ਵਿੱਚ ਹਰ ਮੈਂਬਰ ਵੱਲੋਂ ਜਮ੍ਹਾਂ ਕੀਤੀ ਜਾਣ ਵਾਲੀ ਤੈਅ ਰਕਮ। ਉਦਾਹਰਣ: 100 ਜਾਂ 200'],
  'saveProfile.meetingsRequiredPerMonth':['Example: 4 for weekly meetings, 1 for monthly.','उदाहरण: साप्ताहिक के लिए 4, मासिक के लिए 1।','ਉਦਾਹਰਣ: ਹਫ਼ਤਾਵਾਰੀ ਲਈ 4, ਮਹੀਨਾਵਾਰ ਲਈ 1।'],
  'saveProfile.president':['Full name of the President; printed on statements for signature.','अध्यक्ष का पूरा नाम; विवरणों पर हस्ताक्षर के लिए छपेगा।','ਪ੍ਰਧਾਨ ਦਾ ਪੂਰਾ ਨਾਮ; ਵਿਵਰਣਾਂ ਤੇ ਦਸਤਖ਼ਤ ਲਈ ਛਪੇਗਾ।'],
  'saveProfile.secretary':['Full name of the Secretary; printed on statements for signature.','सचिव का पूरा नाम; विवरणों पर हस्ताक्षर के लिए छपेगा।','ਸਕੱਤਰ ਦਾ ਪੂਰਾ ਨਾਮ; ਵਿਵਰਣਾਂ ਤੇ ਦਸਤਖ਼ਤ ਲਈ ਛਪੇਗਾ।'],
  'saveProfile.treasurer':['Full name of the Treasurer / bookkeeper; printed on statements for signature.','कोषाध्यक्ष / हिसाब रखने वाले का पूरा नाम; विवरणों पर छपेगा।','ਖ਼ਜ਼ਾਨਚੀ / ਹਿਸਾਬ ਰੱਖਣ ਵਾਲੇ ਦਾ ਪੂਰਾ ਨਾਮ; ਵਿਵਰਣਾਂ ਤੇ ਛਪੇਗਾ।'],
  'saveProfile.contact':['10-digit mobile number of the group\'s contact person.','समूह के संपर्क व्यक्ति का 10 अंकों का मोबाइल नंबर।','ਸਮੂਹ ਦੇ ਸੰਪਰਕ ਵਿਅਕਤੀ ਦਾ 10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ।'],
  'saveProfile.financialYearStart':['Use 04-01 for the usual April–March financial year.','सामान्य अप्रैल–मार्च वित्त वर्ष के लिए 04-01 लिखें।','ਆਮ ਅਪ੍ਰੈਲ–ਮਾਰਚ ਵਿੱਤੀ ਸਾਲ ਲਈ 04-01 ਲਿਖੋ।'],
  'addBank.bank':['Bank where the SHG account is held. Example: State Bank of India','जिस बैंक में समूह का खाता है। उदाहरण: भारतीय स्टेट बैंक','ਜਿਸ ਬੈਂਕ ਵਿੱਚ ਸਮੂਹ ਦਾ ਖਾਤਾ ਹੈ। ਉਦਾਹਰਣ: ਭਾਰਤੀ ਸਟੇਟ ਬੈਂਕ'],
  'addBank.branch':['Branch name as in the passbook. Example: Rampur','पासबुक में लिखा शाखा का नाम। उदाहरण: रामपुर','ਪਾਸਬੁੱਕ ਵਿੱਚ ਲਿਖਿਆ ਸ਼ਾਖਾ ਦਾ ਨਾਮ। ਉਦਾਹਰਣ: ਰਾਮਪੁਰ'],
  'addBank.accno':['SHG savings account number, digits only, exactly as in the passbook.','समूह के बचत खाते का नंबर, केवल अंक, पासबुक के अनुसार।','ਸਮੂਹ ਦੇ ਬੱਚਤ ਖਾਤੇ ਦਾ ਨੰਬਰ, ਸਿਰਫ਼ ਅੰਕ, ਪਾਸਬੁੱਕ ਅਨੁਸਾਰ।'],
  'addBank.ifsc':['11 characters: 4 letters, then 0, then 6 letters/digits. Example: SBIN0001234','11 अक्षर: 4 अक्षर, फिर 0, फिर 6 अक्षर/अंक। उदाहरण: SBIN0001234','11 ਅੱਖਰ: 4 ਅੱਖਰ, ਫਿਰ 0, ਫਿਰ 6 ਅੱਖਰ/ਅੰਕ। ਉਦਾਹਰਣ: SBIN0001234'],
  'saveMember.name':['Name as on Aadhaar / bank passbook. Example: Sunita Devi','आधार / बैंक पासबुक के अनुसार नाम। उदाहरण: सुनीता देवी','ਆਧਾਰ / ਬੈਂਕ ਪਾਸਬੁੱਕ ਅਨੁਸਾਰ ਨਾਮ। ਉਦਾਹਰਣ: ਸੁਨੀਤਾ ਦੇਵੀ'],
  'saveMember.relation':['W/o (wife of), D/o (daughter of) or S/o — to match the next field.','W/o (पत्नी), D/o (पुत्री) या S/o — अगले खाने के अनुसार।','W/o (ਪਤਨੀ), D/o (ਧੀ) ਜਾਂ S/o — ਅਗਲੇ ਖਾਨੇ ਅਨੁਸਾਰ।'],
  'saveMember.fatherHusband':['Father\'s name if unmarried, husband\'s name if married. Example: Ram Lal','अविवाहित हो तो पिता का, विवाहित हो तो पति का नाम। उदाहरण: राम लाल','ਅਣਵਿਆਹੀ ਹੋਵੇ ਤਾਂ ਪਿਤਾ ਦਾ, ਵਿਆਹੀ ਹੋਵੇ ਤਾਂ ਪਤੀ ਦਾ ਨਾਮ। ਉਦਾਹਰਣ: ਰਾਮ ਲਾਲ'],
  'saveMember.mobile':['10-digit number starting with 6, 7, 8 or 9. Used for WhatsApp statements.','6, 7, 8 या 9 से शुरू होने वाला 10 अंकों का नंबर। व्हाट्सऐप विवरण के लिए।','6, 7, 8 ਜਾਂ 9 ਤੋਂ ਸ਼ੁਰੂ ਹੋਣ ਵਾਲਾ 10 ਅੰਕਾਂ ਦਾ ਨੰਬਰ। ਵਟਸਐਪ ਵਿਵਰਣ ਲਈ।'],
  'saveMember.email':['Optional. Needed only to email statements.','वैकल्पिक। केवल ईमेल से विवरण भेजने के लिए।','ਚੋਣਵਾਂ। ਸਿਰਫ਼ ਈਮੇਲ ਰਾਹੀਂ ਵਿਵਰਣ ਭੇਜਣ ਲਈ।'],
  'saveMember.doj':['Date she actually joined the SHG. For existing members use the old joining date, not today.','सदस्य के समूह में असल में जुड़ने की तारीख। पुराने सदस्यों के लिए पुरानी तारीख, आज की नहीं।','ਮੈਂਬਰ ਦੇ ਸਮੂਹ ਵਿੱਚ ਅਸਲ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਣ ਦੀ ਮਿਤੀ। ਪੁਰਾਣੇ ਮੈਂਬਰਾਂ ਲਈ ਪੁਰਾਣੀ ਮਿਤੀ, ਅੱਜ ਦੀ ਨਹੀਂ।'],
  'saveMember.status':['Active members take part in meetings. Mark Exited only after her savings and loans are settled.','सक्रिय सदस्य बैठकों में भाग लेती हैं। बचत और ऋण निपटाने के बाद ही "बाहर" चुनें।','ਚਾਲੂ ਮੈਂਬਰ ਮੀਟਿੰਗਾਂ ਵਿੱਚ ਹਿੱਸਾ ਲੈਂਦੀਆਂ ਹਨ। ਬੱਚਤ ਤੇ ਕਰਜ਼ਾ ਨਿਪਟਾਉਣ ਮਗਰੋਂ ਹੀ "ਬਾਹਰ" ਚੁਣੋ।'],
  'saveMember.occupation':['Main livelihood. Example: Agriculture, Dairy, Tailoring, Labour','मुख्य आजीविका। उदाहरण: खेती, डेयरी, सिलाई, मज़दूरी','ਮੁੱਖ ਰੋਜ਼ੀ-ਰੋਟੀ। ਉਦਾਹਰਣ: ਖੇਤੀ, ਡੇਅਰੀ, ਸਿਲਾਈ, ਮਜ਼ਦੂਰੀ'],
  'saveMember.nominee':['Person who receives her savings if something happens to her.','जिसे सदस्य की अनुपस्थिति में बचत मिलेगी उसका नाम।','ਜਿਸ ਨੂੰ ਮੈਂਬਰ ਨਾਲ ਕੁਝ ਹੋ ਜਾਣ ਤੇ ਬੱਚਤ ਮਿਲੇਗੀ ਉਸ ਦਾ ਨਾਮ।'],
  'saveMember.bankAccno':['Member\'s own bank account number (digits only) — needed for LokOS.','सदस्य का अपना बैंक खाता नंबर (केवल अंक) — लोकओएस के लिए ज़रूरी।','ਮੈਂਬਰ ਦਾ ਆਪਣਾ ਬੈਂਕ ਖਾਤਾ ਨੰਬਰ (ਸਿਰਫ਼ ਅੰਕ) — ਲੋਕਓਐਸ ਲਈ ਲੋੜੀਂਦਾ।'],
  'saveMember.bankIfsc':['11 characters. Example: SBIN0001234','11 अक्षर। उदाहरण: SBIN0001234','11 ਅੱਖਰ। ਉਦਾਹਰਣ: SBIN0001234'],
  'postMeeting.date':['Actual date the meeting was held. It cannot be a future date.','बैठक की वास्तविक तारीख। भविष्य की तारीख नहीं हो सकती।','ਮੀਟਿੰਗ ਦੀ ਅਸਲ ਮਿਤੀ। ਭਵਿੱਖ ਦੀ ਮਿਤੀ ਨਹੀਂ ਹੋ ਸਕਦੀ।'],
  'postMeeting.place':['Where the meeting was held. Example: Panchayat Bhawan','बैठक कहाँ हुई। उदाहरण: पंचायत भवन','ਮੀਟਿੰਗ ਕਿੱਥੇ ਹੋਈ। ਉਦਾਹਰਣ: ਪੰਚਾਇਤ ਭਵਨ'],
  'postMeeting.mode':['Cash if money was handed over in the meeting; Bank/UPI if it came directly to the bank account.','बैठक में नकद दिया तो "नकद"; सीधे बैंक खाते में आया तो बैंक/यूपीआई।','ਮੀਟਿੰਗ ਵਿੱਚ ਨਕਦ ਦਿੱਤਾ ਤਾਂ "ਨਕਦ"; ਸਿੱਧਾ ਬੈਂਕ ਖਾਤੇ ਵਿੱਚ ਆਇਆ ਤਾਂ ਬੈਂਕ/ਯੂ.ਪੀ.ਆਈ.'],
  'postMeeting.newloan_amount':['Amount sanctioned in this meeting. It cannot be more than the cash/bank available on that date.','इस बैठक में स्वीकृत राशि। उस तारीख को उपलब्ध नकद/बैंक से अधिक नहीं हो सकती।','ਇਸ ਮੀਟਿੰਗ ਵਿੱਚ ਮਨਜ਼ੂਰ ਰਕਮ। ਉਸ ਮਿਤੀ ਨੂੰ ਉਪਲਬਧ ਨਕਦ/ਬੈਂਕ ਤੋਂ ਵੱਧ ਨਹੀਂ ਹੋ ਸਕਦੀ।'],
  'postMeeting.newloan_rate':['Interest % per year decided by the group. Example: 12 means ₹1 per ₹100 per month.','समूह द्वारा तय सालाना ब्याज %। उदाहरण: 12 यानी ₹100 पर ₹1 प्रति माह।','ਸਮੂਹ ਵੱਲੋਂ ਤੈਅ ਸਾਲਾਨਾ ਵਿਆਜ %। ਉਦਾਹਰਣ: 12 ਮਤਲਬ ₹100 ਤੇ ₹1 ਪ੍ਰਤੀ ਮਹੀਨਾ।'],
  'postMeeting.newloan_inst':['Number of monthly instalments. Example: 10','मासिक किस्तों की संख्या। उदाहरण: 10','ਮਹੀਨਾਵਾਰ ਕਿਸ਼ਤਾਂ ਦੀ ਗਿਣਤੀ। ਉਦਾਹਰਣ: 10'],
  'postMeeting.exp_amount':['Meeting expense actually paid. Example: 150 for tea and stationery.','बैठक पर वास्तव में किया गया खर्च। उदाहरण: चाय व स्टेशनरी के 150।','ਮੀਟਿੰਗ ਤੇ ਅਸਲ ਵਿੱਚ ਕੀਤਾ ਖਰਚਾ। ਉਦਾਹਰਣ: ਚਾਹ ਤੇ ਸਟੇਸ਼ਨਰੀ ਦੇ 150।'],
  'postMeeting.exp_narration':['What the money was spent on. Example: Register and pens','पैसा किस काम पर खर्च हुआ। उदाहरण: रजिस्टर और पेन','ਪੈਸਾ ਕਿਸ ਕੰਮ ਤੇ ਖਰਚ ਹੋਇਆ। ਉਦਾਹਰਣ: ਰਜਿਸਟਰ ਤੇ ਪੈੱਨ'],
  'postMeeting.exp_approvedBy':['Name of the person who approved this expense.','जिसने यह खर्च मंज़ूर किया उसका नाम।','ਜਿਸ ਨੇ ਇਹ ਖਰਚਾ ਮਨਜ਼ੂਰ ਕੀਤਾ ਉਸ ਦਾ ਨਾਮ।'],
  'postMeeting.depositAmount':['Cash taken to the bank after the meeting. It cannot exceed the cash in hand.','बैठक के बाद बैंक में जमा किया गया नकद। हाथ में नकद से अधिक नहीं हो सकता।','ਮੀਟਿੰਗ ਮਗਰੋਂ ਬੈਂਕ ਵਿੱਚ ਜਮ੍ਹਾਂ ਕੀਤਾ ਨਕਦ। ਹੱਥ ਵਿੱਚ ਨਕਦ ਤੋਂ ਵੱਧ ਨਹੀਂ ਹੋ ਸਕਦਾ।'],
  'postMeeting.depositDate':['Date the money was actually deposited — on or after the meeting date.','पैसे वास्तव में जमा करने की तारीख — बैठक की तारीख या उसके बाद।','ਪੈਸੇ ਅਸਲ ਵਿੱਚ ਜਮ੍ਹਾਂ ਕਰਨ ਦੀ ਮਿਤੀ — ਮੀਟਿੰਗ ਦੀ ਮਿਤੀ ਜਾਂ ਉਸ ਤੋਂ ਬਾਅਦ।'],
  'postMeeting.depositRef':['Pay-in slip number or UPI reference.','पे-इन स्लिप नंबर या यूपीआई संदर्भ।','ਪੇ-ਇਨ ਸਲਿੱਪ ਨੰਬਰ ਜਾਂ ਯੂ.ਪੀ.ਆਈ. ਹਵਾਲਾ।'],
  'postMeeting.actualReceived':['Count the cash physically. If it differs from the total shown, enter the real amount and give the reason.','नकद गिनकर लिखें। दिखाए कुल से अलग हो तो असली राशि लिखें और कारण बताएँ।','ਨਕਦ ਗਿਣ ਕੇ ਲਿਖੋ। ਦਿਖਾਏ ਕੁੱਲ ਤੋਂ ਵੱਖਰਾ ਹੋਵੇ ਤਾਂ ਅਸਲ ਰਕਮ ਲਿਖੋ ਤੇ ਕਾਰਨ ਦੱਸੋ।'],
  'postMeeting.adjustmentReason':['Why the counted cash differs. Example: Rs 10 short, change not available','गिना नकद अलग क्यों है। उदाहरण: ₹10 कम, खुले पैसे नहीं थे','ਗਿਣਿਆ ਨਕਦ ਵੱਖਰਾ ਕਿਉਂ ਹੈ। ਉਦਾਹਰਣ: ₹10 ਘੱਟ, ਖੁੱਲ੍ਹੇ ਪੈਸੇ ਨਹੀਂ ਸਨ'],
  'postMeeting.nextMeetingDate':['Date of the next meeting; shown in the meeting record.','अगली बैठक की तारीख; बैठक रिकॉर्ड में दिखेगी।','ਅਗਲੀ ਮੀਟਿੰਗ ਦੀ ਮਿਤੀ; ਮੀਟਿੰਗ ਰਿਕਾਰਡ ਵਿੱਚ ਦਿਖੇਗੀ।'],
  'postSavingsEntry.memberId':['Member whose savings you are changing.','जिस सदस्य की बचत बदल रहे हैं।','ਜਿਸ ਮੈਂਬਰ ਦੀ ਬੱਚਤ ਬਦਲ ਰਹੇ ਹੋ।'],
  'postSavingsEntry.dir':['Deposit adds to savings; Withdrawal reduces it.','जमा से बचत बढ़ती है; निकासी से घटती है।','ਜਮ੍ਹਾਂ ਨਾਲ ਬੱਚਤ ਵਧਦੀ ਹੈ; ਨਿਕਾਸੀ ਨਾਲ ਘਟਦੀ ਹੈ।'],
  'postSavingsEntry.amount':['Whole rupees. A withdrawal cannot be more than the member\'s savings balance.','पूरे रुपये। निकासी सदस्य की बचत शेष से अधिक नहीं हो सकती।','ਪੂਰੇ ਰੁਪਏ। ਨਿਕਾਸੀ ਮੈਂਬਰ ਦੇ ਬੱਚਤ ਬਕਾਏ ਤੋਂ ਵੱਧ ਨਹੀਂ ਹੋ ਸਕਦੀ।'],
  'saveLoan.memberId':['Member taking the loan.','ऋण लेने वाली सदस्य।','ਕਰਜ਼ਾ ਲੈਣ ਵਾਲੀ ਮੈਂਬਰ।'],
  'saveLoan.purpose':['What the loan is for. Example: Dairy, Tailoring, Kirana shop, Children\'s education','ऋण किस काम के लिए। उदाहरण: डेयरी, सिलाई, किराना दुकान, बच्चों की पढ़ाई','ਕਰਜ਼ਾ ਕਿਸ ਕੰਮ ਲਈ। ਉਦਾਹਰਣ: ਡੇਅਰੀ, ਸਿਲਾਈ, ਕਰਿਆਨਾ ਦੁਕਾਨ, ਬੱਚਿਆਂ ਦੀ ਪੜ੍ਹਾਈ'],
  'saveLoan.sanctionDate':['Date the group approved the loan.','जिस दिन समूह ने ऋण मंज़ूर किया।','ਜਿਸ ਦਿਨ ਸਮੂਹ ਨੇ ਕਰਜ਼ਾ ਮਨਜ਼ੂਰ ਕੀਤਾ।'],
  'saveLoan.disbursementDate':['Date the money was actually handed over. Interest counts from this date.','जिस दिन पैसा वास्तव में दिया। ब्याज इसी तारीख से गिना जाता है।','ਜਿਸ ਦਿਨ ਪੈਸਾ ਅਸਲ ਵਿੱਚ ਦਿੱਤਾ। ਵਿਆਜ ਇਸੇ ਮਿਤੀ ਤੋਂ ਗਿਣਿਆ ਜਾਂਦਾ ਹੈ।'],
  'saveLoan.mode':['Cash or bank from which the loan is paid; it must have enough balance on that date.','जिस नकद/बैंक से ऋण दिया जा रहा है; उस तारीख को पर्याप्त शेष होना चाहिए।','ਜਿਸ ਨਕਦ/ਬੈਂਕ ਤੋਂ ਕਰਜ਼ਾ ਦਿੱਤਾ ਜਾ ਰਿਹਾ ਹੈ; ਉਸ ਮਿਤੀ ਨੂੰ ਲੋੜੀਂਦਾ ਬਕਾਇਆ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ।'],
  'saveLoan.principal':['Loan amount in rupees. Example: 10000','ऋण राशि रुपये में। उदाहरण: 10000','ਕਰਜ਼ੇ ਦੀ ਰਕਮ ਰੁਪਇਆਂ ਵਿੱਚ। ਉਦਾਹਰਣ: 10000'],
  'saveLoan.interestRate':['Interest % per year. Example: 12 means ₹1 per ₹100 per month.','सालाना ब्याज %। उदाहरण: 12 यानी ₹100 पर ₹1 प्रति माह।','ਸਾਲਾਨਾ ਵਿਆਜ %। ਉਦਾਹਰਣ: 12 ਮਤਲਬ ₹100 ਤੇ ₹1 ਪ੍ਰਤੀ ਮਹੀਨਾ।'],
  'saveLoan.instalments':['Number of instalments to repay. Example: 10','चुकाने की किस्तों की संख्या। उदाहरण: 10','ਮੋੜਨ ਲਈ ਕਿਸ਼ਤਾਂ ਦੀ ਗਿਣਤੀ। ਉਦਾਹਰਣ: 10'],
  'saveLoan.frequency':['How often an instalment falls due — Weekly, Fortnightly or Monthly.','किस्त कितने समय में देय है — साप्ताहिक, पाक्षिक या मासिक।','ਕਿਸ਼ਤ ਕਿੰਨੇ ਸਮੇਂ ਬਾਅਦ ਦੇਣੀ ਹੈ — ਹਫ਼ਤਾਵਾਰੀ, ਪੰਦਰਵਾੜਾ ਜਾਂ ਮਹੀਨਾਵਾਰ।'],
  'saveLoan.interestMethod':['Reducing = interest on the remaining balance (usual for SHGs). Flat = interest on the full amount for the whole period.','घटते शेष = बचे हुए मूलधन पर ब्याज (समूहों में आम)। फ्लैट = पूरी राशि पर पूरी अवधि का ब्याज।','ਘਟਦਾ ਬਕਾਇਆ = ਬਾਕੀ ਮੂਲ ਰਕਮ ਤੇ ਵਿਆਜ (ਸਮੂਹਾਂ ਵਿੱਚ ਆਮ)। ਫਲੈਟ = ਪੂਰੀ ਰਕਮ ਤੇ ਪੂਰੀ ਮਿਆਦ ਦਾ ਵਿਆਜ।'],
  'saveCIF.date':['Date the CIF amount reached the SHG bank account.','जिस दिन सीआईएफ राशि समूह के बैंक खाते में आई।','ਜਿਸ ਦਿਨ ਸੀ.ਆਈ.ਐਫ਼. ਰਕਮ ਸਮੂਹ ਦੇ ਬੈਂਕ ਖਾਤੇ ਵਿੱਚ ਆਈ।'],
  'saveCIF.source':['Who gave it. Example: Rampur CLF / Village Organisation name','किसने दिया। उदाहरण: रामपुर सीएलएफ / ग्राम संगठन का नाम','ਕਿਸ ਨੇ ਦਿੱਤਾ। ਉਦਾਹਰਣ: ਰਾਮਪੁਰ ਸੀ.ਐਲ.ਐਫ਼. / ਗ੍ਰਾਮ ਸੰਗਠਨ ਦਾ ਨਾਮ'],
  'saveCIF.amount':['Amount received, as per the sanction/transfer advice.','प्राप्त राशि, स्वीकृति/ट्रांसफर सूचना के अनुसार।','ਪ੍ਰਾਪਤ ਰਕਮ, ਮਨਜ਼ੂਰੀ/ਟ੍ਰਾਂਸਫਰ ਸੂਚਨਾ ਅਨੁਸਾਰ।'],
  'saveCIF.rate':['Interest % per year as fixed by your VO/CLF in the sanction letter. Enter 0 if none.','वीओ/सीएलएफ के स्वीकृति पत्र के अनुसार सालाना ब्याज %। न हो तो 0।','ਗ੍ਰਾਮ ਸੰਗਠਨ/ਸੀ.ਐਲ.ਐਫ਼. ਦੇ ਮਨਜ਼ੂਰੀ ਪੱਤਰ ਅਨੁਸਾਰ ਸਾਲਾਨਾ ਵਿਆਜ %। ਨਾ ਹੋਵੇ ਤਾਂ 0।'],
  'saveCIF.period':['Number of months to repay, as per the sanction letter.','चुकाने के महीनों की संख्या, स्वीकृति पत्र के अनुसार।','ਮੋੜਨ ਦੇ ਮਹੀਨਿਆਂ ਦੀ ਗਿਣਤੀ, ਮਨਜ਼ੂਰੀ ਪੱਤਰ ਅਨੁਸਾਰ।'],
  'saveCIF.mode':['The account where the CIF was credited (normally the SHG bank account).','जिस खाते में सीआईएफ आया (आम तौर पर समूह का बैंक खाता)।','ਜਿਸ ਖਾਤੇ ਵਿੱਚ ਸੀ.ਆਈ.ਐਫ਼. ਆਇਆ (ਆਮ ਤੌਰ ਤੇ ਸਮੂਹ ਦਾ ਬੈਂਕ ਖਾਤਾ)।'],
  'saveCIFRepayment.principal':['Principal part of this instalment. Enter principal and interest separately.','इस किस्त का मूलधन भाग। मूलधन और ब्याज अलग-अलग लिखें।','ਇਸ ਕਿਸ਼ਤ ਦਾ ਮੂਲ ਰਕਮ ਹਿੱਸਾ। ਮੂਲ ਰਕਮ ਤੇ ਵਿਆਜ ਵੱਖਰੇ ਲਿਖੋ।'],
  'saveCIFRepayment.interest':['Interest part of this instalment (0 if none).','इस किस्त का ब्याज भाग (न हो तो 0)।','ਇਸ ਕਿਸ਼ਤ ਦਾ ਵਿਆਜ ਹਿੱਸਾ (ਨਾ ਹੋਵੇ ਤਾਂ 0)।'],
  'saveRF.amount':['Revolving Fund received, as per the sanction/transfer advice.','प्राप्त रिवॉल्विंग फंड, स्वीकृति/ट्रांसफर सूचना के अनुसार।','ਪ੍ਰਾਪਤ ਘੁੰਮਦਾ ਫੰਡ, ਮਨਜ਼ੂਰੀ/ਟ੍ਰਾਂਸਫਰ ਸੂਚਨਾ ਅਨੁਸਾਰ।'],
  'saveRF.rate':['Usually 0 because RF is a grant. Change only if your sanction says otherwise.','आम तौर पर 0, क्योंकि आरएफ अनुदान है। स्वीकृति में अलग लिखा हो तभी बदलें।','ਆਮ ਤੌਰ ਤੇ 0, ਕਿਉਂਕਿ ਆਰ.ਐਫ਼. ਗ੍ਰਾਂਟ ਹੈ। ਮਨਜ਼ੂਰੀ ਵਿੱਚ ਵੱਖਰਾ ਲਿਖਿਆ ਹੋਵੇ ਤਾਂ ਹੀ ਬਦਲੋ।'],
  'saveBankLoanSanction.type':['TL = Term Loan (fixed instalments). CC = Cash Credit (limit you draw and repay).','TL = सावधि ऋण (तय किस्तें)। CC = कैश क्रेडिट (सीमा जिससे निकालें और लौटाएँ)।','TL = ਮਿਆਦੀ ਕਰਜ਼ਾ (ਤੈਅ ਕਿਸ਼ਤਾਂ)। CC = ਕੈਸ਼ ਕ੍ਰੈਡਿਟ (ਹੱਦ ਜਿਸ ਵਿੱਚੋਂ ਕਢਵਾਓ ਤੇ ਮੋੜੋ)।'],
  'saveBankLoanSanction.sanctionedAmount':['Sanctioned limit/amount exactly as in the bank\'s sanction letter.','बैंक के स्वीकृति पत्र के अनुसार स्वीकृत सीमा/राशि।','ਬੈਂਕ ਦੇ ਮਨਜ਼ੂਰੀ ਪੱਤਰ ਅਨੁਸਾਰ ਮਨਜ਼ੂਰ ਹੱਦ/ਰਕਮ।'],
  'saveBankLoanSanction.rate':['Interest % per year as per the sanction letter.','स्वीकृति पत्र के अनुसार सालाना ब्याज %।','ਮਨਜ਼ੂਰੀ ਪੱਤਰ ਅਨੁਸਾਰ ਸਾਲਾਨਾ ਵਿਆਜ %।'],
  'saveBankLoanSanction.instalmentAmount':['EMI amount from the sanction letter (Term Loan only).','स्वीकृति पत्र की किस्त राशि (केवल सावधि ऋण)।','ਮਨਜ਼ੂਰੀ ਪੱਤਰ ਦੀ ਕਿਸ਼ਤ ਰਕਮ (ਸਿਰਫ਼ ਮਿਆਦੀ ਕਰਜ਼ਾ)।'],
  'saveBankLoanDrawal.amount':['Amount drawn now. It cannot exceed the undrawn sanctioned limit.','अभी निकाली गई राशि। बिना निकाली स्वीकृत सीमा से अधिक नहीं हो सकती।','ਹੁਣ ਕੱਢੀ ਰਕਮ। ਬਿਨਾਂ ਕੱਢੀ ਮਨਜ਼ੂਰ ਹੱਦ ਤੋਂ ਵੱਧ ਨਹੀਂ ਹੋ ਸਕਦੀ।'],
  'saveBankLoanRepayment.principal':['Principal paid to the bank, as per the bank statement.','बैंक को चुकाया मूलधन, बैंक विवरण के अनुसार।','ਬੈਂਕ ਨੂੰ ਮੋੜੀ ਮੂਲ ਰਕਮ, ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਅਨੁਸਾਰ।'],
  'saveBankLoanRepayment.interest':['Interest charged by the bank, as per the bank statement.','बैंक द्वारा लगाया ब्याज, बैंक विवरण के अनुसार।','ਬੈਂਕ ਵੱਲੋਂ ਲਗਾਇਆ ਵਿਆਜ, ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਅਨੁਸਾਰ।'],
  'saveManualTxn.amount':['Amount in rupees. Prefer the normal menus (Meetings, Loans, CIF) for regular entries.','रुपये में राशि। सामान्य प्रविष्टियों के लिए मीटिंग, ऋण, सीआईएफ मेनू का उपयोग करें।','ਰੁਪਇਆਂ ਵਿੱਚ ਰਕਮ। ਆਮ ਐਂਟਰੀਆਂ ਲਈ ਮੀਟਿੰਗ, ਕਰਜ਼ਾ, ਸੀ.ਆਈ.ਐਫ਼. ਮੇਨੂ ਵਰਤੋ।'],
  'saveManualTxn.narration':['Say clearly why. Example: Paid for stationery for the meeting. Needed for audit.','साफ़ कारण लिखें। उदाहरण: बैठक की स्टेशनरी का भुगतान। ऑडिट के लिए ज़रूरी।','ਸਾਫ਼ ਕਾਰਨ ਲਿਖੋ। ਉਦਾਹਰਣ: ਮੀਟਿੰਗ ਦੀ ਸਟੇਸ਼ਨਰੀ ਦਾ ਭੁਗਤਾਨ। ਆਡਿਟ ਲਈ ਜ਼ਰੂਰੀ।'],
  'saveOpening.openingCash':['Cash physically in hand on the opening date — count it.','शुरुआती तारीख को हाथ में असल नकद — गिनकर लिखें।','ਸ਼ੁਰੂਆਤੀ ਮਿਤੀ ਨੂੰ ਹੱਥ ਵਿੱਚ ਅਸਲ ਨਕਦ — ਗਿਣ ਕੇ ਲਿਖੋ।'],
  'saveOpening.openingBank':['Bank balance on the opening date as shown in the passbook.','शुरुआती तारीख का बैंक शेष, पासबुक के अनुसार।','ਸ਼ੁਰੂਆਤੀ ਮਿਤੀ ਦਾ ਬੈਂਕ ਬਕਾਇਆ, ਪਾਸਬੁੱਕ ਅਨੁਸਾਰ।'],
  'saveOpening.openingDate':['Cut-off date from which you start using the app (balances as at the end of the day before your first entry).','जिस तारीख से ऐप का उपयोग शुरू करना है (पहली प्रविष्टि से पिछले दिन के अंत की स्थिति)।','ਜਿਸ ਮਿਤੀ ਤੋਂ ਐਪ ਵਰਤਣੀ ਸ਼ੁਰੂ ਕਰਨੀ ਹੈ (ਪਹਿਲੀ ਐਂਟਰੀ ਤੋਂ ਪਿਛਲੇ ਦਿਨ ਦੇ ਅੰਤ ਦੀ ਸਥਿਤੀ)।'],
  'saveBankInterest.amount':['Interest credited by the bank, as shown in the passbook.','बैंक द्वारा जमा किया ब्याज, पासबुक के अनुसार।','ਬੈਂਕ ਵੱਲੋਂ ਜਮ੍ਹਾਂ ਕੀਤਾ ਵਿਆਜ, ਪਾਸਬੁੱਕ ਅਨੁਸਾਰ।'],
  'postDepositToBank.ref':['Pay-in slip number or UPI reference.','पे-इन स्लिप नंबर या यूपीआई संदर्भ।','ਪੇ-ਇਨ ਸਲਿੱਪ ਨੰਬਰ ਜਾਂ ਯੂ.ਪੀ.ਆਈ. ਹਵਾਲਾ।'],
  'addExpCat.cat':['A new kind of expense. Example: Stationery, Refreshments, Travel','खर्च की नई मद। उदाहरण: स्टेशनरी, जलपान, यात्रा','ਖਰਚੇ ਦੀ ਨਵੀਂ ਮੱਦ। ਉਦਾਹਰਣ: ਸਟੇਸ਼ਨਰੀ, ਜਲ-ਪਾਣੀ, ਸਫ਼ਰ'],
  'saveUserSettings.currentUserName':['Name of the person using the app now; recorded in the Audit Trail.','ऐप चलाने वाले का नाम; ऑडिट ट्रेल में दर्ज होगा।','ਐਪ ਚਲਾਉਣ ਵਾਲੇ ਦਾ ਨਾਮ; ਆਡਿਟ ਟ੍ਰੇਲ ਵਿੱਚ ਦਰਜ ਹੋਵੇਗਾ।'],
  'generateLoanApplication.requestedAmount':['Amount you are asking the bank for. Keep it within your Micro Credit Plan.','बैंक से माँगी जा रही राशि। इसे अपने सूक्ष्म ऋण योजना के भीतर रखें।','ਬੈਂਕ ਤੋਂ ਮੰਗੀ ਜਾ ਰਹੀ ਰਕਮ। ਇਸ ਨੂੰ ਆਪਣੀ ਸੂਖਮ ਕਰਜ਼ਾ ਯੋਜਨਾ ਦੇ ਅੰਦਰ ਰੱਖੋ।'],
  // generic fall-backs (used when a form has no specific hint for that field)
  'date':['Date the event actually happened (not a future date).','जिस दिन घटना वास्तव में हुई (भविष्य की तारीख नहीं)।','ਜਿਸ ਦਿਨ ਘਟਨਾ ਅਸਲ ਵਿੱਚ ਹੋਈ (ਭਵਿੱਖ ਦੀ ਮਿਤੀ ਨਹੀਂ)।'],
  'amount':['Amount in whole rupees. Check the zeros.','पूरे रुपये में राशि। शून्य ध्यान से जाँचें।','ਪੂਰੇ ਰੁਪਇਆਂ ਵਿੱਚ ਰਕਮ। ਸਿਫ਼ਰਾਂ ਧਿਆਨ ਨਾਲ ਜਾਂਚੋ।'],
  'narration':['Short clear reason, for the Audit Trail.','संक्षिप्त स्पष्ट कारण, ऑडिट ट्रेल के लिए।','ਛੋਟਾ ਸਾਫ਼ ਕਾਰਨ, ਆਡਿਟ ਟ੍ਰੇਲ ਲਈ।'],
  'mode':['Cash, Bank or UPI — where the money actually went in or out.','नकद, बैंक या यूपीआई — पैसा असल में कहाँ आया/गया।','ਨਕਦ, ਬੈਂਕ ਜਾਂ ਯੂ.ਪੀ.ਆਈ. — ਪੈਸਾ ਅਸਲ ਵਿੱਚ ਕਿੱਥੋਂ ਆਇਆ/ਗਿਆ।']
};

/* ---- Live "does this value look wrong?" checks. Return [en,hi,pa] or '' ---- */
const FIELD_CHECKS = {
  mobile: v=>{ v=(v||'').trim(); if(!v) return ''; return /^[6-9]\d{9}$/.test(v) ? '' : ['Mobile should be 10 digits starting with 6, 7, 8 or 9.','मोबाइल 10 अंकों का हो और 6, 7, 8 या 9 से शुरू हो।','ਮੋਬਾਈਲ 10 ਅੰਕਾਂ ਦਾ ਹੋਵੇ ਤੇ 6, 7, 8 ਜਾਂ 9 ਤੋਂ ਸ਼ੁਰੂ ਹੋਵੇ।']; },
  contact: v=>FIELD_CHECKS.mobile(v),
  email: v=>{ v=(v||'').trim(); if(!v) return ''; return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? '' : ['This does not look like an email address.','यह ईमेल पता सही नहीं लगता।','ਇਹ ਈਮੇਲ ਪਤਾ ਸਹੀ ਨਹੀਂ ਲੱਗਦਾ।']; },
  ifsc: v=>{ v=(v||'').trim(); if(!v) return ''; return /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(v) ? '' : ['IFSC is 11 characters: 4 letters, 0, then 6 letters/digits.','आईएफ़एससी 11 अक्षर: 4 अक्षर, 0, फिर 6 अक्षर/अंक।','ਆਈ.ਐਫ਼.ਐਸ.ਸੀ. 11 ਅੱਖਰ: 4 ਅੱਖਰ, 0, ਫਿਰ 6 ਅੱਖਰ/ਅੰਕ।']; },
  bankIfsc: v=>FIELD_CHECKS.ifsc(v),
  accno: v=>{ v=(v||'').trim(); if(!v) return ''; return /^\d{9,18}$/.test(v) ? '' : ['Account number is usually 9 to 18 digits, no spaces or letters.','खाता नंबर आम तौर पर 9 से 18 अंक, बिना स्पेस या अक्षर।','ਖਾਤਾ ਨੰਬਰ ਆਮ ਤੌਰ ਤੇ 9 ਤੋਂ 18 ਅੰਕ, ਬਿਨਾਂ ਖਾਲੀ ਥਾਂ ਜਾਂ ਅੱਖਰ।']; },
  bankAccno: v=>FIELD_CHECKS.accno(v),
  name: v=>{ v=(v||'').trim(); if(!v) return ''; if(/\d/.test(v)) return ['A name should not contain digits.','नाम में अंक नहीं होने चाहिए।','ਨਾਮ ਵਿੱਚ ਅੰਕ ਨਹੀਂ ਹੋਣੇ ਚਾਹੀਦੇ।']; return v.length<2 ? ['Name is too short.','नाम बहुत छोटा है।','ਨਾਮ ਬਹੁਤ ਛੋਟਾ ਹੈ।'] : ''; },
  amount: v=>{ if(v===''||v==null) return ''; const n=parseFloat(v); if(!(n>0)) return ['Amount must be more than zero.','राशि शून्य से अधिक होनी चाहिए।','ਰਕਮ ਸਿਫ਼ਰ ਤੋਂ ਵੱਧ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।']; return n>=1000000 ? ['This is a very large amount (₹10 lakh or more) — please check the zeros.','यह बहुत बड़ी राशि (₹10 लाख या अधिक) है — शून्य जाँच लें।','ਇਹ ਬਹੁਤ ਵੱਡੀ ਰਕਮ (₹10 ਲੱਖ ਜਾਂ ਵੱਧ) ਹੈ — ਸਿਫ਼ਰਾਂ ਜਾਂਚ ਲਓ।'] : ''; },
  principal: v=>FIELD_CHECKS.amount(v),
  newloan_amount: v=>FIELD_CHECKS.amount(v),
  sanctionedAmount: v=>FIELD_CHECKS.amount(v),
  openingCash: v=>{ const n=parseFloat(v); return (v!==''&&n<0) ? ['Cash cannot be negative.','नकद ऋणात्मक नहीं हो सकता।','ਨਕਦ ਰਿਣਾਤਮਕ ਨਹੀਂ ਹੋ ਸਕਦਾ।'] : ''; },
  openingBank: v=>FIELD_CHECKS.openingCash(v),
  interestRate: v=>{ if(v===''||v==null) return ''; const n=parseFloat(v); if(n<0) return ['Interest rate cannot be negative.','ब्याज दर ऋणात्मक नहीं हो सकती।','ਵਿਆਜ ਦਰ ਰਿਣਾਤਮਕ ਨਹੀਂ ਹੋ ਸਕਦੀ।']; if(n===0) return ['0% means interest-free. Is that intended?','0% यानी ब्याज-मुक्त। क्या यही चाहिए?','0% ਮਤਲਬ ਬਿਨਾਂ ਵਿਆਜ। ਕੀ ਇਹੀ ਚਾਹੀਦਾ ਹੈ?']; return n>36 ? ['Rate above 36% a year looks too high — did you type a monthly rate? (12% a year = 1% a month)','36% सालाना से ऊपर बहुत अधिक लगता है — कहीं मासिक दर तो नहीं लिखी? (12% सालाना = 1% मासिक)','36% ਸਾਲਾਨਾ ਤੋਂ ਉੱਪਰ ਬਹੁਤ ਵੱਧ ਲੱਗਦਾ ਹੈ — ਕਿਤੇ ਮਹੀਨਾਵਾਰ ਦਰ ਤਾਂ ਨਹੀਂ ਲਿਖੀ? (12% ਸਾਲਾਨਾ = 1% ਮਹੀਨਾ)'] : ''; },
  rate: v=>FIELD_CHECKS.interestRate(v),
  newloan_rate: v=>FIELD_CHECKS.interestRate(v),
  instalments: v=>{ if(v===''||v==null) return ''; const n=parseInt(v); return (n>=1&&n<=120) ? '' : ['Instalments should be between 1 and 120.','किस्तें 1 से 120 के बीच होनी चाहिए।','ਕਿਸ਼ਤਾਂ 1 ਤੋਂ 120 ਵਿਚਕਾਰ ਹੋਣੀਆਂ ਚਾਹੀਦੀਆਂ ਹਨ।']; },
  newloan_inst: v=>FIELD_CHECKS.instalments(v),
  period: v=>FIELD_CHECKS.instalments(v),
  tenureMonths: v=>FIELD_CHECKS.instalments(v),
  compulsorySavingAmount: v=>{ if(v===''||v==null) return ''; return parseFloat(v)>0 ? '' : ['Compulsory saving should be more than zero.','अनिवार्य बचत शून्य से अधिक होनी चाहिए।','ਲਾਜ਼ਮੀ ਬੱਚਤ ਸਿਫ਼ਰ ਤੋਂ ਵੱਧ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।']; }
};
const FUTURE_OK_FIELDS = ['nextDueDate','nextMeetingDate','fromDate','repayFrequency'];
function fieldFutureCheck(name, v){
  if(!v || FUTURE_OK_FIELDS.includes(name)) return '';
  if(!/(^date$|Date$)/.test(name)) return '';
  return (v > todayStr()) ? ['This is a future date. Enter the date the event actually happened.','यह भविष्य की तारीख है। घटना की वास्तविक तारीख लिखें।','ਇਹ ਭਵਿੱਖ ਦੀ ਮਿਤੀ ਹੈ। ਘਟਨਾ ਦੀ ਅਸਲ ਮਿਤੀ ਲਿਖੋ।'] : '';
}
function applyFieldHints(root){
  try{
    if(!root || !root.querySelectorAll) return;
    root.querySelectorAll('form[onsubmit]').forEach(form=>{
      const m = (form.getAttribute('onsubmit')||'').match(/return\s+([A-Za-z0-9_]+)\(/);
      const fn = m ? m[1] : '';
      form.querySelectorAll('input[name],select[name],textarea[name]').forEach(el=>{
        const name = el.getAttribute('name');
        if(!name || el.type==='hidden' || el.type==='checkbox' || el.type==='file') return;
        if(el.nextElementSibling && el.nextElementSibling.classList && el.nextElementSibling.classList.contains('fhint')) return;
        const h = FIELD_HINTS[fn+'.'+name] || FIELD_HINTS[name];
        const hasCheck = FIELD_CHECKS[name] || /(^date$|Date$)/.test(name);
        if(!h && !hasCheck) return;
        const box = document.createElement('div'); box.className = 'fhint';
        const tip = document.createElement('span'); tip.className = 'fhint-tip'; tip.textContent = h ? ('💡 '+pick3(h)) : '';
        const warn = document.createElement('span'); warn.className = 'fhint-warn';
        box.appendChild(tip); box.appendChild(warn);
        el.insertAdjacentElement('afterend', box);
        const run = ()=>{
          const v = (el.value||'');
          let w = FIELD_CHECKS[name] ? FIELD_CHECKS[name](v) : '';
          if(!w) w = fieldFutureCheck(name, v);
          warn.textContent = w ? ('⚠ '+pick3(w)) : '';
        };
        el.addEventListener('input', run); el.addEventListener('change', run); run();
      });
    });
  }catch(e){}
}

/* ---- Video tutorials: guided lessons (EN/HI/PA) + slots for the user's own recorded videos ---- */
const TUTORIALS = [
 {id:'t1', route:'profile', icon:'◎', title:['1. Set up your SHG profile','1. समूह प्रोफ़ाइल भरें','1. ਸਮੂਹ ਪ੍ਰੋਫ਼ਾਈਲ ਭਰੋ'], steps:[
  ['Open SHG Profile from the menu.','मेनू से "SHG प्रोफ़ाइल" खोलें।','ਮੇਨੂ ਵਿੱਚੋਂ "ਸਮੂਹ ਪ੍ਰੋਫ਼ਾਈਲ" ਖੋਲ੍ਹੋ।'],
  ['Fill SHG name, village, block, district exactly as in the bank passbook.','समूह का नाम, गाँव, ब्लॉक, जिला बैंक पासबुक के अनुसार भरें।','ਸਮੂਹ ਦਾ ਨਾਮ, ਪਿੰਡ, ਬਲਾਕ, ਜ਼ਿਲ੍ਹਾ ਬੈਂਕ ਪਾਸਬੁੱਕ ਅਨੁਸਾਰ ਭਰੋ।'],
  ['Enter meeting day, frequency and the fixed compulsory saving amount.','बैठक का दिन, आवृत्ति और तय अनिवार्य बचत राशि लिखें।','ਮੀਟਿੰਗ ਦਾ ਦਿਨ, ਗਿਣਤੀ ਅਤੇ ਤੈਅ ਲਾਜ਼ਮੀ ਬੱਚਤ ਰਕਮ ਲਿਖੋ।'],
  ['Enter President, Secretary and Treasurer names — they print on statements.','अध्यक्ष, सचिव, कोषाध्यक्ष के नाम लिखें — ये विवरणों पर छपेंगे।','ਪ੍ਰਧਾਨ, ਸਕੱਤਰ, ਖ਼ਜ਼ਾਨਚੀ ਦੇ ਨਾਮ ਲਿਖੋ — ਇਹ ਵਿਵਰਣਾਂ ਤੇ ਛਪਣਗੇ।'],
  ['Press Save. Read the grey tips under each field if unsure.','सेव दबाएँ। संदेह हो तो हर खाने के नीचे के सुझाव पढ़ें।','ਸੇਵ ਦਬਾਓ। ਸ਼ੱਕ ਹੋਵੇ ਤਾਂ ਹਰ ਖਾਨੇ ਹੇਠਲੇ ਸੁਝਾਅ ਪੜ੍ਹੋ।']]},
 {id:'t2', route:'members', icon:'◈', title:['2. Add members','2. सदस्य जोड़ें','2. ਮੈਂਬਰ ਜੋੜੋ'], steps:[
  ['Open Members and press Add Member.','"सदस्य" खोलें और "सदस्य जोड़ें" दबाएँ।','"ਮੈਂਬਰ" ਖੋਲ੍ਹੋ ਅਤੇ "ਮੈਂਬਰ ਜੋੜੋ" ਦਬਾਓ।'],
  ['Type name, father/husband name and a 10-digit mobile number.','नाम, पिता/पति का नाम और 10 अंकों का मोबाइल नंबर लिखें।','ਨਾਮ, ਪਿਤਾ/ਪਤੀ ਦਾ ਨਾਮ ਅਤੇ 10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ ਲਿਖੋ।'],
  ['Enter the real joining date — for old members, the old date.','असल जुड़ने की तारीख लिखें — पुराने सदस्यों की पुरानी तारीख।','ਸ਼ਾਮਲ ਹੋਣ ਦੀ ਅਸਲ ਮਿਤੀ ਲਿਖੋ — ਪੁਰਾਣੇ ਮੈਂਬਰਾਂ ਦੀ ਪੁਰਾਣੀ ਮਿਤੀ।'],
  ['Add bank account and IFSC if available (needed for LokOS).','उपलब्ध हो तो बैंक खाता और आईएफ़एससी जोड़ें (लोकओएस के लिए)।','ਹੋਵੇ ਤਾਂ ਬੈਂਕ ਖਾਤਾ ਅਤੇ ਆਈ.ਐਫ਼.ਐਸ.ਸੀ. ਜੋੜੋ (ਲੋਕਓਐਸ ਲਈ)।'],
  ['Save. Repeat for each member.','सेव करें। हर सदस्य के लिए दोहराएँ।','ਸੇਵ ਕਰੋ। ਹਰ ਮੈਂਬਰ ਲਈ ਦੁਹਰਾਓ।']]},
 {id:'t3', route:'bulkimport', icon:'⇪', title:['3. Bring in existing group data','3. पुराने समूह का डेटा लाएँ','3. ਪੁਰਾਣੇ ਸਮੂਹ ਦਾ ਡਾਟਾ ਲਿਆਓ'], steps:[
  ['Open Bulk Import and download the templates.','"बल्क इम्पोर्ट" खोलें और टेम्पलेट डाउनलोड करें।','"ਬਲਕ ਇੰਪੋਰਟ" ਖੋਲ੍ਹੋ ਅਤੇ ਟੈਮਪਲੇਟ ਡਾਊਨਲੋਡ ਕਰੋ।'],
  ['Fill opening savings per member and existing loans in Excel.','एक्सेल में हर सदस्य की शुरुआती बचत और मौजूदा ऋण भरें।','ਐਕਸਲ ਵਿੱਚ ਹਰ ਮੈਂਬਰ ਦੀ ਸ਼ੁਰੂਆਤੀ ਬੱਚਤ ਅਤੇ ਮੌਜੂਦਾ ਕਰਜ਼ੇ ਭਰੋ।'],
  ['Upload the file, read the preview and fix any red rows.','फ़ाइल अपलोड करें, पूर्वावलोकन पढ़ें और लाल पंक्तियाँ ठीक करें।','ਫ਼ਾਈਲ ਅਪਲੋਡ ਕਰੋ, ਪੂਰਵ-ਦਰਸ਼ਨ ਪੜ੍ਹੋ ਅਤੇ ਲਾਲ ਕਤਾਰਾਂ ਠੀਕ ਕਰੋ।'],
  ['Confirm the import. Check the Trial Balance afterwards.','इम्पोर्ट की पुष्टि करें। बाद में ट्रायल बैलेंस जाँचें।','ਇੰਪੋਰਟ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ। ਬਾਅਦ ਵਿੱਚ ਟ੍ਰਾਇਲ ਬੈਲੈਂਸ ਜਾਂਚੋ।']]},
 {id:'t4', route:'meetings', icon:'◷', title:['4. Record a meeting','4. बैठक दर्ज करें','4. ਮੀਟਿੰਗ ਦਰਜ ਕਰੋ'], steps:[
  ['Open Meetings. Set the real meeting date and place.','"बैठक" खोलें। असली तारीख और स्थान लिखें।','"ਮੀਟਿੰਗ" ਖੋਲ੍ਹੋ। ਅਸਲ ਮਿਤੀ ਅਤੇ ਸਥਾਨ ਲਿਖੋ।'],
  ['Mark attendance; enter savings and loan repayments for each member.','उपस्थिति लगाएँ; हर सदस्य की बचत और ऋण वापसी लिखें।','ਹਾਜ਼ਰੀ ਲਗਾਓ; ਹਰ ਮੈਂਬਰ ਦੀ ਬੱਚਤ ਅਤੇ ਕਰਜ਼ਾ ਵਾਪਸੀ ਲਿਖੋ।'],
  ['Add any new loan or expense decided in the meeting.','बैठक में तय नया ऋण या खर्च जोड़ें।','ਮੀਟਿੰਗ ਵਿੱਚ ਤੈਅ ਨਵਾਂ ਕਰਜ਼ਾ ਜਾਂ ਖਰਚਾ ਜੋੜੋ।'],
  ['Review the summary, count the cash, then Post. Posting writes all accounting entries once.','सारांश देखें, नकद गिनें, फिर पोस्ट करें। पोस्ट से सारी लेखा प्रविष्टियाँ एक बार बन जाती हैं।','ਸਾਰ ਵੇਖੋ, ਨਕਦ ਗਿਣੋ, ਫਿਰ ਪੋਸਟ ਕਰੋ। ਪੋਸਟ ਨਾਲ ਸਾਰੀਆਂ ਲੇਖਾ ਐਂਟਰੀਆਂ ਇੱਕ ਵਾਰ ਬਣਦੀਆਂ ਹਨ।'],
  ['If something is wrong, use Reverse — never delete.','कुछ गलत हो तो "रिवर्स" करें — कभी डिलीट नहीं।','ਕੁਝ ਗਲਤ ਹੋਵੇ ਤਾਂ "ਰਿਵਰਸ" ਕਰੋ — ਕਦੇ ਮਿਟਾਓ ਨਹੀਂ।']]},
 {id:'t5', route:'loans', icon:'◐', title:['5. Give a member loan','5. सदस्य को ऋण दें','5. ਮੈਂਬਰ ਨੂੰ ਕਰਜ਼ਾ ਦਿਓ'], steps:[
  ['Open Members Loan and press New Loan.','"सदस्य ऋण" खोलें और "नया ऋण" दबाएँ।','"ਮੈਂਬਰ ਕਰਜ਼ਾ" ਖੋਲ੍ਹੋ ਅਤੇ "ਨਵਾਂ ਕਰਜ਼ਾ" ਦਬਾਓ।'],
  ['Choose the member, enter purpose, amount, yearly rate and instalments.','सदस्य चुनें; उद्देश्य, राशि, सालाना दर और किस्तें लिखें।','ਮੈਂਬਰ ਚੁਣੋ; ਮਕਸਦ, ਰਕਮ, ਸਾਲਾਨਾ ਦਰ ਅਤੇ ਕਿਸ਼ਤਾਂ ਲਿਖੋ।'],
  ['Pick Reducing or Flat interest as decided by the group.','समूह के निर्णय अनुसार घटते शेष या फ्लैट ब्याज चुनें।','ਸਮੂਹ ਦੇ ਫ਼ੈਸਲੇ ਅਨੁਸਾਰ ਘਟਦਾ ਬਕਾਇਆ ਜਾਂ ਫਲੈਟ ਵਿਆਜ ਚੁਣੋ।'],
  ['Save and open the schedule to see every instalment.','सेव करें और हर किस्त देखने के लिए शेड्यूल खोलें।','ਸੇਵ ਕਰੋ ਅਤੇ ਹਰ ਕਿਸ਼ਤ ਵੇਖਣ ਲਈ ਸ਼ਡਿਊਲ ਖੋਲ੍ਹੋ।']]},
 {id:'t6', route:'cif', icon:'◑', title:['6. Record CIF / Revolving Fund','6. सीआईएफ / रिवॉल्विंग फंड दर्ज करें','6. ਸੀ.ਆਈ.ਐਫ਼. / ਘੁੰਮਦਾ ਫੰਡ ਦਰਜ ਕਰੋ'], steps:[
  ['Open CIF (or Revolving Fund).','"सीआईएफ" (या "रिवॉल्विंग फंड") खोलें।','"ਸੀ.ਆਈ.ਐਫ਼." (ਜਾਂ "ਘੁੰਮਦਾ ਫੰਡ") ਖੋਲ੍ਹੋ।'],
  ['Enter date received, source, amount, rate and period from the sanction letter.','प्राप्ति तिथि, स्रोत, राशि, दर और अवधि स्वीकृति पत्र से लिखें।','ਮਿਲਣ ਦੀ ਮਿਤੀ, ਸਰੋਤ, ਰਕਮ, ਦਰ ਅਤੇ ਮਿਆਦ ਮਨਜ਼ੂਰੀ ਪੱਤਰ ਤੋਂ ਲਿਖੋ।'],
  ['Later record each repayment with principal and interest separately.','बाद में हर वापसी मूलधन और ब्याज अलग-अलग दर्ज करें।','ਬਾਅਦ ਵਿੱਚ ਹਰ ਵਾਪਸੀ ਮੂਲ ਰਕਮ ਤੇ ਵਿਆਜ ਵੱਖਰੇ ਦਰਜ ਕਰੋ।']]},
 {id:'t7', route:'bankloan', icon:'🏛', title:['7. Bank loan to SHG','7. समूह को बैंक ऋण','7. ਸਮੂਹ ਨੂੰ ਬੈਂਕ ਕਰਜ਼ਾ'], steps:[
  ['Open Bank Loan to SHG and add the sanction (TL or CC) from the bank letter.','"समूह को बैंक ऋण" खोलें और बैंक पत्र से स्वीकृति (टीएल/सीसी) जोड़ें।','"ਸਮੂਹ ਨੂੰ ਬੈਂਕ ਕਰਜ਼ਾ" ਖੋਲ੍ਹੋ ਅਤੇ ਬੈਂਕ ਪੱਤਰ ਤੋਂ ਮਨਜ਼ੂਰੀ (ਟੀ.ਐਲ./ਸੀ.ਸੀ.) ਜੋੜੋ।'],
  ['Record each drawal when money arrives in the bank.','पैसा बैंक में आने पर हर निकासी दर्ज करें।','ਪੈਸਾ ਬੈਂਕ ਵਿੱਚ ਆਉਣ ਤੇ ਹਰ ਨਿਕਾਸੀ ਦਰਜ ਕਰੋ।'],
  ['Record repayments from the bank statement, principal and interest separately.','बैंक विवरण से वापसी दर्ज करें — मूलधन व ब्याज अलग।','ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਤੋਂ ਵਾਪਸੀ ਦਰਜ ਕਰੋ — ਮੂਲ ਰਕਮ ਤੇ ਵਿਆਜ ਵੱਖਰੇ।']]},
 {id:'t8', route:'monthlystatements', icon:'▤', title:['8. Month-end and statements','8. माह-अंत और विवरण','8. ਮਹੀਨਾ-ਅੰਤ ਅਤੇ ਵਿਵਰਣ'], steps:[
  ['Open Data Quality and fix any red items first.','पहले "डेटा गुणवत्ता" खोलकर लाल मदें ठीक करें।','ਪਹਿਲਾਂ "ਡਾਟਾ ਗੁਣਵੱਤਾ" ਖੋਲ੍ਹ ਕੇ ਲਾਲ ਮੱਦਾਂ ਠੀਕ ਕਰੋ।'],
  ['Open Monthly Statements, choose the month, preview and Print All.','"मासिक विवरण" खोलें, माह चुनें, पूर्वावलोकन करें और "सब प्रिंट करें" दबाएँ।','"ਮਾਸਿਕ ਵਿਵਰਣ" ਖੋਲ੍ਹੋ, ਮਹੀਨਾ ਚੁਣੋ, ਪੂਰਵ-ਦਰਸ਼ਨ ਕਰੋ ਅਤੇ "ਸਭ ਪ੍ਰਿੰਟ ਕਰੋ" ਦਬਾਓ।'],
  ['After handing them out, mark them Sent.','बाँटने के बाद "भेजा गया" चिह्नित करें।','ਵੰਡਣ ਮਗਰੋਂ "ਭੇਜਿਆ ਗਿਆ" ਨਿਸ਼ਾਨ ਲਗਾਓ।'],
  ['Run Month Closing and take a Backup.','माह समापन करें और बैकअप लें।','ਮਹੀਨਾ ਸਮਾਪਤੀ ਕਰੋ ਅਤੇ ਬੈਕਅੱਪ ਲਓ।']]},
 {id:'t9', route:'backup', icon:'⬇', title:['9. Backup and restore','9. बैकअप और रीस्टोर','9. ਬੈਕਅੱਪ ਅਤੇ ਰੀਸਟੋਰ'], steps:[
  ['Open Backup. Press Download Backup after every meeting.','"बैकअप" खोलें। हर बैठक के बाद "बैकअप डाउनलोड" दबाएँ।','"ਬੈਕਅੱਪ" ਖੋਲ੍ਹੋ। ਹਰ ਮੀਟਿੰਗ ਮਗਰੋਂ "ਬੈਕਅੱਪ ਡਾਊਨਲੋਡ" ਦਬਾਓ।'],
  ['Keep the file in WhatsApp saved messages / a pen-drive.','फ़ाइल व्हाट्सऐप सेव्ड मैसेज / पेन-ड्राइव में रखें।','ਫ਼ਾਈਲ ਵਟਸਐਪ ਸੇਵਡ ਮੈਸੇਜ / ਪੈੱਨ-ਡਰਾਈਵ ਵਿੱਚ ਰੱਖੋ।'],
  ['On a new phone, open the app, use Restore and pick the file.','नए फ़ोन में ऐप खोलें, "रीस्टोर" से फ़ाइल चुनें।','ਨਵੇਂ ਫ਼ੋਨ ਵਿੱਚ ਐਪ ਖੋਲ੍ਹੋ, "ਰੀਸਟੋਰ" ਨਾਲ ਫ਼ਾਈਲ ਚੁਣੋ।']]}
 ,{id:'t10', route:'dataquality', icon:'⚠', title:['10. When an entry is rejected (difference check)','10. जब प्रविष्टि अस्वीकार हो (अंतर जाँच)','10. ਜਦੋਂ ਐਂਟਰੀ ਰੱਦ ਹੋਵੇ (ਫ਼ਰਕ ਜਾਂਚ)'], steps:[
  ['After every entry the app checks that the books still agree.','हर प्रविष्टि के बाद ऐप जाँचता है कि बहियाँ मेल खाती हैं।','ਹਰ ਐਂਟਰੀ ਮਗਰੋਂ ਐਪ ਜਾਂਚਦੀ ਹੈ ਕਿ ਬਹੀਆਂ ਮੇਲ ਖਾਂਦੀਆਂ ਹਨ।'],
  ['If an entry would create a difference, it is NOT saved and a pop-up shows the reason.','अंतर पैदा करने वाली प्रविष्टि सेव नहीं होती; पॉप-अप कारण बताता है।','ਫ਼ਰਕ ਪੈਦਾ ਕਰਨ ਵਾਲੀ ਐਂਟਰੀ ਸੇਵ ਨਹੀਂ ਹੁੰਦੀ; ਪੌਪ-ਅੱਪ ਕਾਰਨ ਦੱਸਦਾ ਹੈ।'],
  ['Read the reason, correct the entry (member, loan or amount) and enter it again.','कारण पढ़ें, प्रविष्टि सुधारें (सदस्य, ऋण या राशि) और फिर दर्ज करें।','ਕਾਰਨ ਪੜ੍ਹੋ, ਐਂਟਰੀ ਠੀਕ ਕਰੋ (ਮੈਂਬਰ, ਕਰਜ਼ਾ ਜਾਂ ਰਕਮ) ਅਤੇ ਦੁਬਾਰਾ ਦਰਜ ਕਰੋ।'],
  ['For a difference already in the data, press the Fix button in the pop-up.','डेटा में पहले से अंतर हो तो पॉप-अप में "ठीक करें" बटन दबाएँ।','ਡਾਟੇ ਵਿੱਚ ਪਹਿਲਾਂ ਤੋਂ ਫ਼ਰਕ ਹੋਵੇ ਤਾਂ ਪੌਪ-ਅੱਪ ਵਿੱਚ "ਠੀਕ ਕਰੋ" ਬਟਨ ਦਬਾਓ।'],
  ['The fix is a reversal kept in the Audit Trail — nothing is deleted.','सुधार एक रिवर्सल है जो ऑडिट ट्रेल में रहता है — कुछ डिलीट नहीं होता।','ਸੁਧਾਰ ਇੱਕ ਰਿਵਰਸਲ ਹੈ ਜੋ ਆਡਿਟ ਟ੍ਰੇਲ ਵਿੱਚ ਰਹਿੰਦਾ ਹੈ — ਕੁਝ ਮਿਟਾਇਆ ਨਹੀਂ ਜਾਂਦਾ।']]}
 ,{id:'t11', route:'dailyimport', icon:'📤', title:['11. Upload daily entries from Excel','11. एक्सेल से दैनिक प्रविष्टियाँ अपलोड करें','11. ਐਕਸਲ ਤੋਂ ਰੋਜ਼ਾਨਾ ਐਂਟਰੀਆਂ ਅੱਪਲੋਡ ਕਰੋ'], steps:[
  ['Open Daily Entries Upload and download the Excel sheet.','"Daily Entries Upload" खोलें और एक्सेल शीट डाउनलोड करें।','"Daily Entries Upload" ਖੋਲ੍ਹੋ ਅਤੇ ਐਕਸਲ ਸ਼ੀਟ ਡਾਊਨਲੋਡ ਕਰੋ।'],
  ['Fill one row for each entry: date, type (Savings, Repayment, Loan Given, Expense, CIF, RF), member, amount.','हर प्रविष्टि की एक पंक्ति भरें: तारीख, प्रकार (बचत, वापसी, ऋण, खर्च, सीआईएफ, आरएफ), सदस्य, राशि।','ਹਰ ਐਂਟਰੀ ਦੀ ਇੱਕ ਕਤਾਰ ਭਰੋ: ਮਿਤੀ, ਕਿਸਮ (ਬੱਚਤ, ਵਾਪਸੀ, ਕਰਜ਼ਾ, ਖਰਚਾ, ਸੀ.ਆਈ.ਐਫ਼., ਆਰ.ਐਫ਼.), ਮੈਂਬਰ, ਰਕਮ।'],
  ['Write member names exactly as in the Members list. Save As CSV.','सदस्य का नाम सूची जैसा ही लिखें। CSV में सेव करें।','ਮੈਂਬਰ ਦਾ ਨਾਮ ਸੂਚੀ ਵਾਂਗ ਹੀ ਲਿਖੋ। CSV ਵਿੱਚ ਸੇਵ ਕਰੋ।'],
  ['Choose the file and press Check my file. Fix any row shown in red.','फ़ाइल चुनें और "Check my file" दबाएँ। लाल दिखी पंक्तियाँ ठीक करें।','ਫ਼ਾਈਲ ਚੁਣੋ ਅਤੇ "Check my file" ਦਬਾਓ। ਲਾਲ ਦਿਖੀਆਂ ਕਤਾਰਾਂ ਠੀਕ ਕਰੋ।'],
  ['Press Post. Entries go in date by date and all books and statements are ready.','"Post" दबाएँ। प्रविष्टियाँ तारीख-दर-तारीख दर्ज होती हैं और सारी बहियाँ व विवरण तैयार।','"Post" ਦਬਾਓ। ਐਂਟਰੀਆਂ ਮਿਤੀ-ਦਰ-ਮਿਤੀ ਦਰਜ ਹੁੰਦੀਆਂ ਹਨ ਅਤੇ ਸਾਰੀਆਂ ਬਹੀਆਂ ਤੇ ਵਿਵਰਣ ਤਿਆਰ।']]}
 ,{id:'t12', route:'voiceentry', icon:'🎤', title:['12. Smart tools: speak, passbook, loan health','12. स्मार्ट टूल्स: बोलना, पासबुक, ऋण की सेहत','12. ਸਮਾਰਟ ਟੂਲਸ: ਬੋਲਣਾ, ਪਾਸਬੁੱਕ, ਕਰਜ਼ੇ ਦੀ ਸਿਹਤ'], steps:[
  ['Open Speak the Meeting. Press the microphone and say names and amounts, for example "Sunita Devi 200 savings".','"बोलकर बैठक भरें" खोलें। माइक दबाकर नाम और राशि बोलें, जैसे "सुनीता देवी 200 बचत"।','"ਬੋਲ ਕੇ ਮੀਟਿੰਗ ਭਰੋ" ਖੋਲ੍ਹੋ। ਮਾਈਕ ਦਬਾ ਕੇ ਨਾਮ ਅਤੇ ਰਕਮ ਬੋਲੋ, ਜਿਵੇਂ "ਸੁਨੀਤਾ ਦੇਵੀ 200 ਬੱਚਤ"।'],
  ['Press Understand. Check every row, correct if needed, then Post.','"समझें" दबाएँ। हर पंक्ति जाँचें, ज़रूरत हो तो सुधारें, फिर दर्ज करें।','"ਸਮਝੋ" ਦਬਾਓ। ਹਰ ਕਤਾਰ ਜਾਂਚੋ, ਲੋੜ ਹੋਵੇ ਤਾਂ ਠੀਕ ਕਰੋ, ਫਿਰ ਦਰਜ ਕਰੋ।'],
  ['Open WhatsApp Passbook and press Send picture next to a member.','"व्हाट्सऐप पासबुक" खोलें और सदस्य के आगे "तस्वीर भेजें" दबाएँ।','"ਵਟਸਐਪ ਪਾਸਬੁੱਕ" ਖੋਲ੍ਹੋ ਅਤੇ ਮੈਂਬਰ ਦੇ ਅੱਗੇ "ਤਸਵੀਰ ਭੇਜੋ" ਦਬਾਓ।'],
  ['Open Loan Health. Red means visit, yellow means remind, green means all fine.','"ऋण की सेहत" खोलें। लाल = मिलें, पीला = याद दिलाएँ, हरा = सब ठीक।','"ਕਰਜ਼ੇ ਦੀ ਸਿਹਤ" ਖੋਲ੍ਹੋ। ਲਾਲ = ਮਿਲੋ, ਪੀਲਾ = ਯਾਦ ਕਰਵਾਓ, ਹਰਾ = ਸਭ ਠੀਕ।'],
  ['New treasurer? Use Practice mode on the Dashboard. Nothing is saved.','नई कोषाध्यक्ष? डैशबोर्ड पर अभ्यास मोड आज़माएँ। कुछ भी सेव नहीं होता।','ਨਵੀਂ ਖਜ਼ਾਨਚੀ? ਡੈਸ਼ਬੋਰਡ ਤੇ ਅਭਿਆਸ ਮੋਡ ਵਰਤੋ। ਕੁਝ ਵੀ ਸੇਵ ਨਹੀਂ ਹੁੰਦਾ।']]}
];
let TUT_CUR = 't1';
function tutVideoLinks(){ if(!DB.settings.videoLinks) DB.settings.videoLinks = {}; return DB.settings.videoLinks; }
function tutVideoEmbed(url){
  url = (url||'').trim(); if(!url) return '';
  let m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  if(m) return `<iframe src="https://www.youtube.com/embed/${esc(m[1])}" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:8px"></iframe>`;
  m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if(m) return `<iframe src="https://drive.google.com/file/d/${esc(m[1])}/preview" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:8px"></iframe>`;
  if(/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return `<video controls src="${esc(url)}" style="width:100%;border-radius:8px"></video>`;
  return `<a class="btn small" target="_blank" rel="noopener" href="${esc(url)}">▶ Open video</a>`;
}
function tutSelect(id){ TUT_CUR = id; render(); }
function tutSpeak(id){
  try{
    const t = TUTORIALS.find(x=>x.id===id); if(!t) return;
    window.speechSynthesis.cancel();
    const text = pick3(t.title)+'. '+t.steps.map((s,i)=>(i+1)+'. '+pick3(s)).join(' ');
    const mu = makeUtterance(text, curLang()); if(!mu){ flash('No '+(curLang()==='hi'?'Hindi':'Punjabi')+' voice on this device — showing text only.','error'); return; }
    if(mu.fallback) flash('ok','Punjabi voice is not installed on this phone — reading with the Hindi voice (accent will differ).');
    window.speechSynthesis.speak(mu.u);
  }catch(e){ flash('Voice is not available on this device.','error'); }
}
function tutStopSpeak(){ try{ window.speechSynthesis.cancel(); }catch(e){} }
function tutSaveLink(id, lang, val){
  const L = tutVideoLinks(); if(!L[id]) L[id] = {}; L[id][lang] = (val||'').trim();
  logAudit('Video tutorial link', id+' ['+lang+'] '+(val?'set':'cleared'));
  saveDB(); render();
}

/* ---- Built-in animated "video" player: slides auto-advance with voice narration; works offline in EN/HI/PA ---- */
let TUTP = {id:null, i:0, playing:false, timer:null, lang:null};
function tpl(){ return TUTP.lang || curLang(); }
function tp(arr){ const l=tpl(); return l==='hi' ? (arr[1]||arr[0]) : (l==='pa' ? (arr[2]||arr[0]) : arr[0]); }
function tp3(en,hi,pa){ return tp([en,hi,pa]); }
function tutVoiceFor(l){ try{ const code = l==='hi'?'hi':(l==='pa'?'pa':'en'); const vs = window.speechSynthesis.getVoices()||[]; return vs.find(v=>(v.lang||'').toLowerCase().replace('_','-').startsWith(code)) || null; }catch(e){ return null; } }

/* ---- Speech for Hindi / Punjabi. Many phones (all iPhones) have NO Punjabi voice. When that is the case the
   Punjabi text is converted letter-by-letter to Devanagari and read by the Hindi voice — the two languages
   share nearly all sounds, so the result is understandable (with a Hindi accent). Presentation only. ---- */
const GURMUKHI_MAP = {'ਅ':'अ','ਆ':'आ','ਇ':'इ','ਈ':'ई','ਉ':'उ','ਊ':'ऊ','ਏ':'ए','ਐ':'ऐ','ਓ':'ओ','ਔ':'औ','ੳ':'उ','ੲ':'इ',
 'ਕ':'क','ਖ':'ख','ਗ':'ग','ਘ':'घ','ਙ':'ङ','ਚ':'च','ਛ':'छ','ਜ':'ज','ਝ':'झ','ਞ':'ञ','ਟ':'ट','ਠ':'ठ','ਡ':'ड','ਢ':'ढ','ਣ':'ण',
 'ਤ':'त','ਥ':'थ','ਦ':'द','ਧ':'ध','ਨ':'न','ਪ':'प','ਫ':'फ','ਬ':'ब','ਭ':'भ','ਮ':'म','ਯ':'य','ਰ':'र','ਲ':'ल','ਵ':'व','ੜ':'ड़','ਸ':'स','ਹ':'ह',
 '\u0A36':'श','\u0A59':'ख़','\u0A5A':'ग़','\u0A5B':'ज़','\u0A5E':'फ़','\u0A33':'ळ',
 'ਾ':'ा','ਿ':'ि','ੀ':'ी','ੁ':'ु','ੂ':'ू','ੇ':'े','ੈ':'ै','ੋ':'ो','ੌ':'ौ','ਂ':'ं','ੰ':'ं','ਁ':'ँ','ਃ':'ः','੍':'्',
 '੦':'०','੧':'१','੨':'२','੩':'३','੪':'४','੫':'५','੬':'६','੭':'७','੮':'८','੯':'९','।':'।'};
function gurmukhiToDevanagari(text){
  const NUK = {'स':'श','ख':'ख़','ग':'ग़','ज':'ज़','फ':'फ़','ल':'ळ'};
  let out='', geminate=false; const s = String(text).replace(/\u0A38\u0A3C/g,'\u0A36').replace(/\u0A16\u0A3C/g,'\u0A59').replace(/\u0A17\u0A3C/g,'\u0A5A').replace(/\u0A1C\u0A3C/g,'\u0A5B').replace(/\u0A2B\u0A3C/g,'\u0A5E').replace(/\u0A32\u0A3C/g,'\u0A33').replace(/\u0A36/g,'\u0A36');
  for(const ch of s){
    if(ch==='ੱ'){ geminate=true; continue; }
    let d = GURMUKHI_MAP[ch]; if(d===undefined) d = ch;
    if(geminate && /[क-हड़ढ़ळ]/.test(d)){ out += d+'्'; geminate=false; }
    out += d;
  }
  return out.replace(/਼/g,'');
}
function speechPlan(L){
  if(L==='en') return {lang:'en-IN', voice:tutVoiceFor('en'), tf:x=>x, fallback:false};
  const v = tutVoiceFor(L);
  if(v) return {lang:L==='hi'?'hi-IN':'pa-IN', voice:v, tf:x=>x, fallback:false};
  if(L==='pa'){ const hv = tutVoiceFor('hi'); if(hv) return {lang:'hi-IN', voice:hv, tf:gurmukhiToDevanagari, fallback:true}; }
  return null;
}
function makeUtterance(text, L){
  try{
    if(!window.speechSynthesis || typeof SpeechSynthesisUtterance==='undefined') return null;
    const pl = speechPlan(L); if(!pl) return null;
    const u = new SpeechSynthesisUtterance(pl.tf(text)); u.lang = pl.lang; if(pl.voice) u.voice = pl.voice;
    return {u, fallback:pl.fallback};
  }catch(e){ return null; }
}
try{ if(window.speechSynthesis){ window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = function(){ try{ window.speechSynthesis.getVoices(); }catch(e){} }; } }catch(e){}
function tutLang(l){ TUTP.lang = l; clearTimeout(TUTP.timer); tutStopSpeak(); tutDraw(); tutRun(); }
function tutPlay(id){ TUTP = {id:id, i:0, playing:true, timer:null, lang:TUTP.lang}; tutDraw(); tutRun(); }
function tutDraw(){
  const t = TUTORIALS.find(x=>x.id===TUTP.id); if(!t) return;
  const n = t.steps.length, i = TUTP.i;
  const cap = tp(t.steps[i]);
  openModal(`<div style="text-align:center">
    <div style="display:flex;justify-content:center;gap:6px;margin-bottom:8px">${[['en','English'],['hi','हिन्दी'],['pa','ਪੰਜਾਬੀ']].map(([c,n])=>`<button class="btn small ${tpl()===c?'':'secondary'}" onclick="tutLang('${c}')">${n}</button>`).join('')}</div>
    <div style="font-size:12px;color:#5b6b7a;margin-bottom:6px">${esc(tp(t.title))}</div>
    <div style="background:linear-gradient(135deg,#1e3a5f,#2f6fa8);color:#fff;border-radius:14px;padding:26px 16px;min-height:170px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:10px">
      <div style="font-size:38px">${t.icon}</div>
      <div style="font-size:13px;opacity:.85">${esc(tp3('Step','चरण','ਕਦਮ'))} ${i+1} / ${n}</div>
      <div style="font-size:19px;font-weight:700;line-height:1.4">${esc(cap)}</div>
    </div>
    <div style="height:6px;background:#dde5ee;border-radius:3px;margin:12px 0"><div style="height:6px;width:${Math.round((i+1)/n*100)}%;background:#2f6fa8;border-radius:3px"></div></div>
    ${(window.speechSynthesis && tpl()!=='en' && !speechPlan(tpl()))?`<div class="hint" style="margin-top:8px;color:#b45309">${esc(tp3('','इस फ़ोन में हिन्दी आवाज़ उपलब्ध नहीं है — केवल लिखित चरण दिखेंगे।','ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਪੰਜਾਬੀ ਆਵਾਜ਼ ਉਪਲਬਧ ਨਹੀਂ ਹੈ — ਸਿਰਫ਼ ਲਿਖਤੀ ਕਦਮ ਦਿਖਣਗੇ।'))}</div>`:((window.speechSynthesis && tpl()==='pa' && speechPlan('pa') && speechPlan('pa').fallback)?`<div class="hint" style="margin-top:8px;color:#b45309">ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਪੰਜਾਬੀ ਆਵਾਜ਼ ਇੰਸਟਾਲ ਨਹੀਂ — ਹਿੰਦੀ ਆਵਾਜ਼ ਨਾਲ ਪੜ੍ਹਿਆ ਜਾ ਰਿਹਾ ਹੈ (ਲਹਿਜ਼ਾ ਵੱਖਰਾ ਹੋਵੇਗਾ)।</div>`:'')}
    <div class="btn-row" style="justify-content:center">
      <button class="btn secondary" onclick="tutStep(-1)">⏮</button>
      <button class="btn" onclick="tutToggle()">${TUTP.playing?'⏸ '+esc(tp3('Pause','रोकें','ਰੋਕੋ')):'▶ '+esc(tp3('Play','चलाएँ','ਚਲਾਓ'))}</button>
      <button class="btn secondary" onclick="tutStep(1)">⏭</button>
    </div>
    <div class="btn-row" style="justify-content:center;margin-top:8px">
      <button class="btn small" onclick="tutClosePlayer();go('${t.route}')">${esc(tp3('Take me to this screen','इस स्क्रीन पर ले चलें','ਇਸ ਸਕ੍ਰੀਨ ਤੇ ਲੈ ਚੱਲੋ'))} →</button>
      <button class="btn small secondary" onclick="tutClosePlayer()">${esc(tp3('Close','बंद करें','ਬੰਦ ਕਰੋ'))}</button>
    </div></div>`);
}
function tutRun(){
  clearTimeout(TUTP.timer);
  if(!TUTP.playing) return;
  const t = TUTORIALS.find(x=>x.id===TUTP.id); if(!t) return;
  const text = tp(t.steps[TUTP.i]);
  let spoke = false;
  const next = ()=>{ if(!TUTP.playing) return; if(TUTP.i < t.steps.length-1){ TUTP.i++; tutDraw(); tutRun(); } else { TUTP.playing=false; tutDraw(); } };
  try{
    if(window.speechSynthesis && typeof SpeechSynthesisUtterance!=='undefined'){
      window.speechSynthesis.cancel();
      const mu = makeUtterance(text, tpl()); if(!mu) throw new Error('no voice'); const u = mu.u;
      u.onend = ()=>{ TUTP.timer = setTimeout(next, 900); };
      u.onerror = ()=>{ TUTP.timer = setTimeout(next, 4500); };
      window.speechSynthesis.speak(u); spoke = true;
      TUTP.timer = setTimeout(()=>{ if(!window.speechSynthesis.speaking) next(); }, 6000+text.length*60); // safety if no voice
    }
  }catch(e){}
  if(!spoke) TUTP.timer = setTimeout(next, 4500 + text.length*50);
}
function tutToggle(){ TUTP.playing = !TUTP.playing; if(!TUTP.playing){ clearTimeout(TUTP.timer); tutStopSpeak(); } else if(TUTP.i>=TUTORIALS.find(x=>x.id===TUTP.id).steps.length-1 && false){} tutDraw(); tutRun(); }
function tutStep(d){ const t=TUTORIALS.find(x=>x.id===TUTP.id); TUTP.i=Math.max(0,Math.min(t.steps.length-1,TUTP.i+d)); clearTimeout(TUTP.timer); tutStopSpeak(); tutDraw(); tutRun(); }
function tutClosePlayer(){ TUTP.playing=false; clearTimeout(TUTP.timer); tutStopSpeak(); closeModal(); }
function viewTutorials(){
  const lang = curLang();
  const t = TUTORIALS.find(x=>x.id===TUT_CUR) || TUTORIALS[0];
  const links = tutVideoLinks();
  const mine = links[t.id] || {};
  const url = mine[lang] || mine.en || '';
  const list = TUTORIALS.map(x=>`<button class="btn small ${x.id===t.id?'':'secondary'}" style="display:block;width:100%;text-align:left;margin-bottom:6px" onclick="tutSelect('${x.id}')">${esc(pick3(x.title))}${(links[x.id]&&(links[x.id].en||links[x.id].hi||links[x.id].pa))?' 🎬':''}</button>`).join('');
  const steps = t.steps.map((s,i)=>`<li style="margin-bottom:8px"><b>${esc(pick3(s))}</b></li>`).join('');
  const slots = [['en','English'],['hi','हिन्दी'],['pa','ਪੰਜਾਬੀ']].map(([k,n])=>
    `<div class="field"><label>${n} video link</label><input value="${esc(mine[k]||'')}" placeholder="https://youtu.be/… or Google Drive / .mp4 link" onchange="tutSaveLink('${t.id}','${k}',this.value)"></div>`).join('');
  return `<h2>${esc(T3('Video Tutorials — How to use and fill','वीडियो ट्यूटोरियल — कैसे उपयोग करें और भरें','ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ — ਕਿਵੇਂ ਵਰਤਣਾ ਅਤੇ ਭਰਨਾ'))}</h2>
  <div class="msg info">${esc(T3('Press ▶ Play video guide for an animated, narrated walkthrough that works offline. Step-by-step guides can also be read aloud. Your own recorded videos (YouTube, Google Drive or .mp4 links) can be added below for each language; playing them needs internet.','चरण-दर-चरण गाइड बिना इंटरनेट चलते हैं और बोलकर सुनाए जा सकते हैं। आपके अपने रिकॉर्ड किए वीडियो (यूट्यूब, गूगल ड्राइव या .mp4 लिंक) हर भाषा के लिए नीचे जोड़ सकते हैं; चलाने के लिए इंटरनेट चाहिए।','ਕਦਮ-ਦਰ-ਕਦਮ ਗਾਈਡ ਬਿਨਾਂ ਇੰਟਰਨੈੱਟ ਚੱਲਦੇ ਹਨ ਅਤੇ ਬੋਲ ਕੇ ਸੁਣਾਏ ਜਾ ਸਕਦੇ ਹਨ। ਤੁਹਾਡੇ ਆਪਣੇ ਰਿਕਾਰਡ ਕੀਤੇ ਵੀਡੀਓ (ਯੂਟਿਊਬ, ਗੂਗਲ ਡਰਾਈਵ ਜਾਂ .mp4 ਲਿੰਕ) ਹਰ ਭਾਸ਼ਾ ਲਈ ਹੇਠਾਂ ਜੋੜ ਸਕਦੇ ਹੋ; ਚਲਾਉਣ ਲਈ ਇੰਟਰਨੈੱਟ ਚਾਹੀਦਾ ਹੈ।'))}</div>
  <div style="display:grid;grid-template-columns:minmax(180px,260px) 1fr;gap:16px;align-items:start" class="tutgrid">
   <div class="card">${list}</div>
   <div class="card">
    <h3>${esc(pick3(t.title))}</h3>
    ${url?('<div style="margin-bottom:12px">'+tutVideoEmbed(url)+'</div>'):''}
    <ol style="padding-left:20px">${steps}</ol>
    <div class="btn-row" style="margin-top:10px">
      <button class="btn" style="background:#c2410c" onclick="tutPlay('${t.id}')">▶ ${esc(T3('Play video guide','वीडियो गाइड चलाएँ','ਵੀਡੀਓ ਗਾਈਡ ਚਲਾਓ'))}</button>
      <button class="btn" onclick="go('${t.route}')">${esc(T3('Take me to this screen','इस स्क्रीन पर ले चलें','ਇਸ ਸਕ੍ਰੀਨ ਤੇ ਲੈ ਚੱਲੋ'))} →</button>
      <button class="btn secondary" onclick="tutSpeak('${t.id}')">🔊 ${esc(T3('Read aloud','बोलकर सुनाएँ','ਬੋਲ ਕੇ ਸੁਣਾਓ'))}</button>
      <button class="btn secondary" onclick="tutStopSpeak()">⏹ ${esc(T3('Stop','रोकें','ਰੋਕੋ'))}</button>
    </div>
    <details style="margin-top:14px"><summary><b>${esc(T3('Add my own recorded video links','अपने रिकॉर्ड किए वीडियो के लिंक जोड़ें','ਆਪਣੇ ਰਿਕਾਰਡ ਕੀਤੇ ਵੀਡੀਓ ਦੇ ਲਿੰਕ ਜੋੜੋ'))}</b></summary>${slots}</details>
   </div></div>`;
}


/* ============================================================ EASY MODE (for users with basic schooling)
   Presentation only: a short menu with plain words, big picture buttons, bigger text, and a button that
   reads the screen aloud. Every full feature stays one tap away ("Show all menus"). */
const EASY_NAV = [
  {id:'dashboard', ic:'🏠', t:['Home','होम','ਘਰ']},
  {id:'meetings', ic:'🧑‍🤝‍🧑', t:['Meeting','बैठक','ਮੀਟਿੰਗ']},
  {id:'members', ic:'👩', t:['Members','सदस्य','ਮੈਂਬਰ']},
  {id:'savings', ic:'💰', t:['Savings','बचत','ਬੱਚਤ']},
  {id:'loans', ic:'🏦', t:['Loans','ऋण','ਕਰਜ਼ਾ']},
  {id:'monthlystatements', ic:'📄', t:['Print statements','विवरण छापें','ਵਿਵਰਣ ਛਾਪੋ']},
  {id:'voiceentry', ic:'🎤', t:['Speak the meeting','बोलकर भरें','ਬੋਲ ਕੇ ਭਰੋ']},
  {id:'passbooks', ic:'📱', t:['WhatsApp passbook','व्हाट्सऐप पासबुक','ਵਟਸਐਪ ਪਾਸਬੁੱਕ']},
  {id:'loanhealth', ic:'🚦', t:['Who is late?','कौन देर से है?','ਕੌਣ ਦੇਰ ਨਾਲ ਹੈ?']},
  {id:'practice', ic:'🧪', t:['Practice (nothing saved)','अभ्यास (कुछ सेव नहीं)','ਅਭਿਆਸ (ਕੁਝ ਸੇਵ ਨਹੀਂ)']},
  {id:'tutorials', ic:'🎬', t:['Learn by video','वीडियो से सीखें','ਵੀਡੀਓ ਤੋਂ ਸਿੱਖੋ']},
  {id:'backup', ic:'💾', t:['Save backup','बैकअप रखें','ਬੈਕਅੱਪ ਰੱਖੋ']},
  {id:'helpai', ic:'❓', t:['Ask for help','मदद माँगें','ਮਦਦ ਮੰਗੋ']}
];
function isEasy(){ return !!(DB && DB.settings && DB.settings.easyMode); }
function setEasyMode(on){ DB.settings.easyMode = !!on; if(on && !DB.settings.textScale) DB.settings.textScale = 1.15; saveDB(); ROUTE='dashboard'; render(); }
function setTextScale(s){ DB.settings.textScale = s; saveDB(); applyEasyLook(); }
function applyEasyLook(){
  try{
    document.body.classList.toggle('easy', isEasy());
    const s = (DB.settings.textScale||1);
    document.body.style.zoom = (s===1 ? '' : String(s));
  }catch(e){}
}
function easyNavHTML(){
  return EASY_NAV.map(n=>`<li><a class="${ROUTE===n.id?'active':''}" onclick="go('${n.id}')" style="font-size:17px;padding:13px 14px">${n.ic} &nbsp;<span>${esc(pick3(n.t))}</span></a></li>`).join('')
   + `<li class="easyfoot"><a onclick="setEasyMode(false)">⚙ &nbsp;<span>${esc(T3('Show all menus','सभी मेनू दिखाएँ','ਸਾਰੇ ਮੇਨੂ ਵਿਖਾਓ'))}</span></a></li>`;
}
function viewEasyHome(){
  const T = (a,b,c)=>esc(T3(a,b,c));
  const tiles = [
    ['meetings','🧑‍🤝‍🧑','#1d4ed8',['Hold a meeting','बैठक करें','ਮੀਟਿੰਗ ਕਰੋ'],['Savings, repayments, new loan','बचत, वापसी, नया ऋण','ਬੱਚਤ, ਵਾਪਸੀ, ਨਵਾਂ ਕਰਜ਼ਾ']],
    ['members','👩','#7c3aed',['Members','सदस्य','ਮੈਂਬਰ'],['Add or see members','सदस्य जोड़ें या देखें','ਮੈਂਬਰ ਜੋੜੋ ਜਾਂ ਵੇਖੋ']],
    ['savings','💰','#15803d',['Savings','बचत','ਬੱਚਤ'],['Deposit or take out','जमा या निकासी','ਜਮ੍ਹਾਂ ਜਾਂ ਨਿਕਾਸੀ']],
    ['loans','🏦','#b45309',['Loans','ऋण','ਕਰਜ਼ਾ'],['Give a loan, see dues','ऋण दें, बकाया देखें','ਕਰਜ਼ਾ ਦਿਓ, ਬਕਾਇਆ ਵੇਖੋ']],
    ['monthlystatements','📄','#0e7490',['Print statements','विवरण छापें','ਵਿਵਰਣ ਛਾਪੋ'],['Monthly slip for each member','हर सदस्य की मासिक पर्ची','ਹਰ ਮੈਂਬਰ ਦੀ ਮਹੀਨਾਵਾਰ ਪਰਚੀ']],
    ['voiceentry','🎤','#0f766e',['Speak the meeting','बोलकर भरें','ਬੋਲ ਕੇ ਭਰੋ'],['Say names and amounts','नाम और राशि बोलें','ਨਾਮ ਅਤੇ ਰਕਮ ਬੋਲੋ']],
    ['passbooks','📱','#16a34a',['WhatsApp passbook','व्हाट्सऐप पासबुक','ਵਟਸਐਪ ਪਾਸਬੁੱਕ'],['Send each member her picture','हर सदस्य को उसकी तस्वीर भेजें','ਹਰ ਮੈਂਬਰ ਨੂੰ ਉਸਦੀ ਤਸਵੀਰ ਭੇਜੋ']],
    ['loanhealth','🚦','#dc2626',['Who is late?','कौन देर से है?','ਕੌਣ ਦੇਰ ਨਾਲ ਹੈ?'],['Green, yellow, red','हरा, पीला, लाल','ਹਰਾ, ਪੀਲਾ, ਲਾਲ']],
    ['practice','🧪','#7c3aed',['Practice','अभ्यास','ਅਭਿਆਸ'],['Try safely, nothing is saved','सुरक्षित आज़माएँ, कुछ सेव नहीं','ਸੁਰੱਖਿਅਤ ਅਜ਼ਮਾਓ, ਕੁਝ ਸੇਵ ਨਹੀਂ']],
    ['tutorials','🎬','#c2410c',['Learn by video','वीडियो से सीखें','ਵੀਡੀਓ ਤੋਂ ਸਿੱਖੋ'],['Step by step, with voice','चरण-दर-चरण, आवाज़ के साथ','ਕਦਮ-ਦਰ-ਕਦਮ, ਆਵਾਜ਼ ਨਾਲ']],
    ['backup','💾','#475569',['Save backup','बैकअप रखें','ਬੈਕਅੱਪ ਰੱਖੋ'],['Do this after every meeting','हर बैठक के बाद करें','ਹਰ ਮੀਟਿੰਗ ਮਗਰੋਂ ਕਰੋ']],
    ['helpai','❓','#be185d',['Ask for help','मदद माँगें','ਮਦਦ ਮੰਗੋ'],['Type or speak your question','सवाल लिखें या बोलें','ਸਵਾਲ ਲਿਖੋ ਜਾਂ ਬੋਲੋ']]
  ].map(([r,ic,col,t,s])=>`<button class="easy-tile" style="background:${col}" onclick="go('${r}')"><span class="ic">${ic}</span><span class="lb">${esc(pick3(t))}</span><span class="sb">${esc(pick3(s))}</span></button>`).join('');
  const members = activeMembers().length;
  const loansOut = DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
  const savings = activeMembers().reduce((s,m)=>s+memberSavingsBalance(m.id),0);
  return remindersCard() + `<div class="section-title"><h2>${T('What do you want to do today?','आज क्या करना है?','ਅੱਜ ਕੀ ਕਰਨਾ ਹੈ?')}</h2></div>
    <div class="easy-grid">${tiles}</div>
    <div class="card"><h3 style="margin-top:0">${T('Our group today','हमारा समूह आज','ਸਾਡਾ ਸਮੂਹ ਅੱਜ')}</h3><div class="easy-sum">
      <div><span>${T('Cash in hand','हाथ में नकद','ਹੱਥ ਵਿੱਚ ਨਕਦ')}</span><b>${rupee(accountBalance('CASH'))}</b></div>
      <div><span>${T('Money in bank','बैंक में पैसा','ਬੈਂਕ ਵਿੱਚ ਪੈਸਾ')}</span><b>${rupee(accountBalance('BANK'))}</b></div>
      <div><span>${T('Total savings of members','सदस्यों की कुल बचत','ਮੈਂਬਰਾਂ ਦੀ ਕੁੱਲ ਬੱਚਤ')}</span><b>${rupee(savings)}</b></div>
      <div><span>${T('Loans given, not yet returned','दिए गए ऋण, जो लौटे नहीं','ਦਿੱਤੇ ਕਰਜ਼ੇ, ਜੋ ਮੁੜੇ ਨਹੀਂ')}</span><b>${rupee(loansOut)}</b></div>
      <div><span>${T('Members','सदस्य','ਮੈਂਬਰ')}</span><b>${members}</b></div></div></div>
    <div class="card"><h3 style="margin-top:0">${T('Text size','अक्षरों का आकार','ਅੱਖਰਾਂ ਦਾ ਆਕਾਰ')}</h3><div class="btn-row">
      ${[[1,'A'],[1.15,'A+'],[1.3,'A++']].map(([s,l])=>`<button class="btn ${(DB.settings.textScale||1)===s?'':'secondary'}" onclick="setTextScale(${s})">${l}</button>`).join('')}
      <button class="btn secondary" onclick="setEasyMode(false)">⚙ ${T('Show all menus','सभी मेनू दिखाएँ','ਸਾਰੇ ਮੇਨੂ ਵਿਖਾਓ')}</button></div>
      <p class="hint">${T('Tip: press the orange 🔊 button on any screen to hear it read aloud.','सुझाव: किसी भी स्क्रीन पर नारंगी 🔊 बटन दबाकर उसे सुनें।','ਸੁਝਾਅ: ਕਿਸੇ ਵੀ ਸਕ੍ਰੀਨ ਤੇ ਸੰਤਰੀ 🔊 ਬਟਨ ਦਬਾ ਕੇ ਉਸਨੂੰ ਸੁਣੋ।')}</p></div>`;
}
function easyModeCard(){
  return `<div class="card" style="border-left:4px solid #15803d;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
    <div><b>🙂 ${esc(T3('Easy Mode','आसान मोड','ਆਸਾਨ ਮੋਡ'))}</b><div class="hint">${esc(T3('Big picture buttons, simple words, bigger text.','बड़े चित्र बटन, सरल शब्द, बड़े अक्षर।','ਵੱਡੇ ਤਸਵੀਰ ਬਟਨ, ਸਰਲ ਸ਼ਬਦ, ਵੱਡੇ ਅੱਖਰ।'))}</div></div>
    <button class="btn" style="background:#15803d" onclick="setEasyMode(true)">${esc(T3('Switch to Easy Mode','आसान मोड चालू करें','ਆਸਾਨ ਮੋਡ ਚਾਲੂ ਕਰੋ'))}</button></div>`;
}
let READ_ON = false;
function readScreenAloud(){
  try{
    if(READ_ON){ window.speechSynthesis.cancel(); READ_ON=false; return; }
    const root = document.getElementById('modalRoot'); const src = (root && root.innerHTML.trim()) ? root : document.getElementById('content');
    let text = (src.innerText||'').replace(/\s+/g,' ').trim().slice(0,1500);
    if(!text){ return; }
    const L = curLang(); const mu = makeUtterance(text, L);
    if(!mu){ flash('error','No '+(L==='hi'?'Hindi':'Punjabi')+' voice on this phone. Install one in Settings → Language / Text-to-speech.'); render(); return; }
    window.speechSynthesis.cancel();
    const u = mu.u; u.onend=()=>{READ_ON=false;}; READ_ON=true; window.speechSynthesis.speak(u);
  }catch(e){}
}

/* ============================================================ SMART TOOLS
   Passbook for WhatsApp, voice meeting entry, loan-health lights, bank-ready package, photo proof,
   reminders, practice mode, group comparison, year in review, logo on prints.
   Everything here READS the existing books or posts through deRun()/postTxn() — no parallel maths. */
function stAddDays(d,n){ const x=new Date(d+'T00:00:00'); x.setDate(x.getDate()+n); return x.toISOString().slice(0,10); }
function stDiff(a,b){ return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000); }
function stT(a,b,c){ return T3(a,b,c); }
function liveTx(){ return DB.transactions.filter(t=>!t.reversed && !t.reversalOf); }

/* ---------- 1. Loan health traffic light ---------- */
// The app's OWN simple guide (not an official rule): green = nothing overdue, amber = one instalment
// unpaid or up to 30 days late, red = two or more instalments unpaid or more than 30 days late.
function loanHealthData(){
  const today = todayStr(), out = [];
  activeMembers().forEach(m=>{
    memberDueInfos(m.id, today).forEach(d=>{
      if(d.fullySettled || d.loan.status==='Closed') return;
      const sched = generateLoanSchedule(d.loan.id, today).filter(s=>s.status!=='Paid' && s.dueDate<=today);
      const n = sched.length, late = n ? stDiff(sched[0].dueDate, today) : 0;
      let light = 'green';
      if(n>=2 || late>30) light = 'red'; else if(n===1) light = 'amber';
      out.push({member:m, loan:d.loan, light, late, n, due:d.totalDue, arrears:d.arrears, outstanding:loanOutstanding(d.loan.id).principal});
    });
  });
  const rank = {red:0, amber:1, green:2};
  return out.sort((a,b)=>rank[a.light]-rank[b.light] || b.late-a.late);
}
function lightAdvice(h){
  if(h.light==='red') return stT('Visit this member and talk about a new repayment plan.','इस सदस्य से मिलें और नई चुकौती योजना पर बात करें।','ਇਸ ਮੈਂਬਰ ਨੂੰ ਮਿਲੋ ਅਤੇ ਨਵੀਂ ਵਾਪਸੀ ਯੋਜਨਾ ਬਾਰੇ ਗੱਲ ਕਰੋ।');
  if(h.light==='amber') return stT('Remind her before the next meeting.','अगली बैठक से पहले याद दिलाएँ।','ਅਗਲੀ ਮੀਟਿੰਗ ਤੋਂ ਪਹਿਲਾਂ ਯਾਦ ਕਰਵਾਓ।');
  return stT('On track. No action needed.','सब ठीक है। कुछ करने की ज़रूरत नहीं।','ਸਭ ਠੀਕ ਹੈ। ਕੁਝ ਕਰਨ ਦੀ ਲੋੜ ਨਹੀਂ।');
}
function lightDot(l){ return `<span style="display:inline-block;width:16px;height:16px;border-radius:50%;background:${l==='red'?'#dc2626':l==='amber'?'#f59e0b':'#16a34a'};vertical-align:middle"></span>`; }
function staleSavers(){
  const cut = stAddDays(todayStr(),-90), tx = liveTx();
  return activeMembers().filter(m=>{
    if(m.joinDate && m.joinDate>cut) return false;
    return !tx.some(t=>t.memberId===m.id && t.credit==='MEMBER_SAVINGS' && t.date>=cut);
  });
}
function viewLoanHealth(){
  const hs = loanHealthData(), c = {red:0,amber:0,green:0}; hs.forEach(h=>c[h.light]++);
  const stale = staleSavers();
  let html = `<div class="section-title"><h2>🚦 ${esc(stT('Loan Health','ऋण की सेहत','ਕਰਜ਼ੇ ਦੀ ਸਿਹਤ'))}</h2></div>
   <div class="grid cols3"><div class="card" style="border-left:5px solid #dc2626"><b style="font-size:26px">${c.red}</b><div>${esc(stT('Need a visit','मिलना ज़रूरी','ਮਿਲਣਾ ਜ਼ਰੂਰੀ'))}</div></div>
   <div class="card" style="border-left:5px solid #f59e0b"><b style="font-size:26px">${c.amber}</b><div>${esc(stT('Remind','याद दिलाएँ','ਯਾਦ ਕਰਵਾਓ'))}</div></div>
   <div class="card" style="border-left:5px solid #16a34a"><b style="font-size:26px">${c.green}</b><div>${esc(stT('On track','ठीक चल रहे','ਠੀਕ ਚੱਲ ਰਹੇ'))}</div></div></div>
   <p class="hint">${esc(stT('Simple guide made by this app (not an official rule): green = nothing overdue; amber = one instalment unpaid; red = two or more unpaid, or more than 30 days late. It is worked out from your own books.','इस ऐप का सरल पैमाना (सरकारी नियम नहीं): हरा = कुछ बकाया नहीं; पीला = एक किस्त बाकी; लाल = दो या अधिक किस्तें बाकी या 30 दिन से अधिक देरी। यह आपकी अपनी बहियों से निकाला गया है।','ਇਸ ਐਪ ਦਾ ਸੌਖਾ ਪੈਮਾਨਾ (ਸਰਕਾਰੀ ਨਿਯਮ ਨਹੀਂ): ਹਰਾ = ਕੁਝ ਬਕਾਇਆ ਨਹੀਂ; ਪੀਲਾ = ਇੱਕ ਕਿਸ਼ਤ ਬਾਕੀ; ਲਾਲ = ਦੋ ਜਾਂ ਵੱਧ ਕਿਸ਼ਤਾਂ ਬਾਕੀ ਜਾਂ 30 ਦਿਨ ਤੋਂ ਵੱਧ ਦੇਰੀ। ਇਹ ਤੁਹਾਡੀਆਂ ਆਪਣੀਆਂ ਬਹੀਆਂ ਤੋਂ ਕੱਢਿਆ ਗਿਆ ਹੈ।'))}</p>`;
  if(!hs.length) html += `<div class="card">${esc(stT('No running loans.','कोई चालू ऋण नहीं।','ਕੋਈ ਚਾਲੂ ਕਰਜ਼ਾ ਨਹੀਂ।'))}</div>`;
  html += hs.map(h=>`<div class="card" style="border-left:5px solid ${h.light==='red'?'#dc2626':h.light==='amber'?'#f59e0b':'#16a34a'}">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div>${lightDot(h.light)} <b>${esc(h.member.name)}</b> <span class="hint">${esc(h.loan.id)}</span></div>
    <div>${esc(stT('Balance','बकाया ऋण','ਬਕਾਇਆ ਕਰਜ਼ਾ'))}: <b>${rupee(h.outstanding)}</b></div></div>
    <div class="hint">${h.n? esc(stT('Unpaid instalments','बाकी किस्तें','ਬਾਕੀ ਕਿਸ਼ਤਾਂ'))+': '+h.n+' · '+esc(stT('late by','देरी','ਦੇਰੀ'))+' '+h.late+' '+esc(stT('days','दिन','ਦਿਨ'))+' · '+esc(stT('due now','अभी देय','ਹੁਣ ਦੇਣਯੋਗ'))+' '+rupee(h.due) : esc(stT('Nothing overdue','कुछ बकाया नहीं','ਕੁਝ ਬਕਾਇਆ ਨਹੀਂ'))}</div>
    <div>👉 ${esc(lightAdvice(h))}</div></div>`).join('');
  if(stale.length) html += `<div class="card" style="border-left:5px solid #f59e0b"><b>${esc(stT('No savings for 90 days','90 दिन से बचत नहीं','90 ਦਿਨਾਂ ਤੋਂ ਬੱਚਤ ਨਹੀਂ'))}</b><div>${stale.map(m=>esc(m.name)).join(', ')}</div></div>`;
  return html;
}

/* ---------- 2. Reminders (shown when the app is opened) ---------- */
function remindersList(){
  const r = [], today = todayStr();
  if(!DB.members.length) return r;
  const last = DB.meetings.map(m=>m.date).filter(Boolean).sort().pop();
  const freq = DB.profile.meetingFrequency||'Monthly';
  if(!last) r.push({lvl:'amber', t:['No meeting recorded yet.','अभी तक कोई बैठक दर्ज नहीं।','ਹਾਲੇ ਤੱਕ ਕੋਈ ਮੀਟਿੰਗ ਦਰਜ ਨਹੀਂ।'], go:'meetings'});
  else{
    const next = freq==='Weekly'?stAddDays(last,7):freq==='Fortnightly'?stAddDays(last,14):addMonths(last,1);
    const d = stDiff(today,next);
    if(d<0) r.push({lvl:'red', t:['Next meeting was due '+(-d)+' day(s) ago ('+fmtDate(next)+').','अगली बैठक '+(-d)+' दिन पहले होनी थी ('+fmtDate(next)+')।','ਅਗਲੀ ਮੀਟਿੰਗ '+(-d)+' ਦਿਨ ਪਹਿਲਾਂ ਹੋਣੀ ਸੀ ('+fmtDate(next)+')।'], go:'meetings'});
    else if(d<=3) r.push({lvl:'blue', t:['Next meeting: '+fmtDate(next)+(d===0?' (today)':' (in '+d+' day(s))'),'अगली बैठक: '+fmtDate(next)+(d===0?' (आज)':' ('+d+' दिन में)'),'ਅਗਲੀ ਮੀਟਿੰਗ: '+fmtDate(next)+(d===0?' (ਅੱਜ)':' ('+d+' ਦਿਨ ਵਿੱਚ)')], go:'meetings'});
  }
  const soon = DB.loans.filter(l=>l.status!=='Closed' && l.nextDueDate && l.nextDueDate>=today && l.nextDueDate<=stAddDays(today,7));
  if(soon.length) r.push({lvl:'blue', t:[soon.length+' loan instalment(s) fall due in the next 7 days.',soon.length+' ऋण किस्तें अगले 7 दिनों में देय हैं।',soon.length+' ਕਰਜ਼ਾ ਕਿਸ਼ਤਾਂ ਅਗਲੇ 7 ਦਿਨਾਂ ਵਿੱਚ ਦੇਣਯੋਗ ਹਨ।'], go:'loans'});
  let reds=0; try{ reds = loanHealthData().filter(h=>h.light==='red').length; }catch(e){}
  if(reds) r.push({lvl:'red', t:[reds+' loan(s) are badly late. Visit these members.',reds+' ऋण बहुत देरी से हैं। इन सदस्यों से मिलें।',reds+' ਕਰਜ਼ੇ ਬਹੁਤ ਦੇਰੀ ਨਾਲ ਹਨ। ਇਨ੍ਹਾਂ ਮੈਂਬਰਾਂ ਨੂੰ ਮਿਲੋ।'], go:'loanhealth'});
  if(DB.transactions.length){
    const bd = DB.settings.lastBackupAt ? daysSince(DB.settings.lastBackupAt) : null;
    if(bd===null || bd>7) r.push({lvl:'amber', t:[bd===null?'No backup taken yet. Save one now.':'Last backup was '+bd+' days ago. Save a new one.',bd===null?'अभी तक बैकअप नहीं लिया। अभी रखें।':'पिछला बैकअप '+bd+' दिन पहले था। नया रखें।',bd===null?'ਹਾਲੇ ਤੱਕ ਬੈਕਅੱਪ ਨਹੀਂ ਲਿਆ। ਹੁਣੇ ਰੱਖੋ।':'ਪਿਛਲਾ ਬੈਕਅੱਪ '+bd+' ਦਿਨ ਪਹਿਲਾਂ ਸੀ। ਨਵਾਂ ਰੱਖੋ।'], go:'backup'});
  }
  return r;
}
function remindersCard(){
  const r = remindersList(); if(!r.length) return '';
  const col = {red:'#dc2626', amber:'#f59e0b', blue:'#2563eb'};
  return `<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">🔔 ${esc(stT('Reminders','याद दिलाने वाली बातें','ਯਾਦ ਦਿਵਾਉਣ ਵਾਲੀਆਂ ਗੱਲਾਂ'))}</h3>`+
    r.map(x=>`<div style="padding:7px 0;border-top:1px solid #e5e7eb;border-left:4px solid ${col[x.lvl]};padding-left:8px;margin-top:4px"><a onclick="go('${x.go}')" style="cursor:pointer">${esc(pick3(x.t))} →</a></div>`).join('')+
    `<p class="hint" style="margin-bottom:0">${esc(stT('Shown whenever you open the app. This app works offline, so it cannot ring in the background.','ऐप खोलते ही दिखता है। यह ऐप ऑफ़लाइन चलता है, इसलिए पीछे से घंटी नहीं बजा सकता।','ਐਪ ਖੋਲ੍ਹਦੇ ਹੀ ਦਿਸਦਾ ਹੈ। ਇਹ ਐਪ ਆਫ਼ਲਾਈਨ ਚੱਲਦੀ ਹੈ, ਇਸ ਲਈ ਪਿੱਛੇ ਤੋਂ ਘੰਟੀ ਨਹੀਂ ਵਜਾ ਸਕਦੀ।'))}</p></div>`;
}

/* ---------- 3. Member passbook (picture / text for WhatsApp) ---------- */
function passbookData(mid){
  const m = DB.members.find(x=>x.id===mid); if(!m) return null;
  const rows = [];
  liveTx().filter(t=>t.memberId===mid).forEach(t=>{
    if(t.credit==='MEMBER_SAVINGS') rows.push({date:t.date, k:['Savings deposited','बचत जमा','ਬੱਚਤ ਜਮ੍ਹਾਂ'], amt:t.amount, sign:'+'});
    else if(t.debit==='MEMBER_SAVINGS') rows.push({date:t.date, k:['Savings withdrawn','बचत निकासी','ਬੱਚਤ ਨਿਕਾਸੀ'], amt:t.amount, sign:'-'});
    else if(t.debit==='MEMBER_LOANS') rows.push({date:t.date, k:['Loan taken','ऋण लिया','ਕਰਜ਼ਾ ਲਿਆ'], amt:t.amount, sign:'+'});
    else if(t.credit==='MEMBER_LOANS') rows.push({date:t.date, k:['Loan repaid','ऋण वापसी','ਕਰਜ਼ਾ ਵਾਪਸੀ'], amt:t.amount, sign:'-'});
    else if(t.credit==='INTEREST_INCOME') rows.push({date:t.date, k:['Interest paid','ब्याज दिया','ਵਿਆਜ ਦਿੱਤਾ'], amt:t.amount, sign:'-'});
  });
  rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  const loans = DB.loans.filter(l=>l.memberId===mid && l.status!=='Closed');
  const loanBal = loans.reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
  const due = memberDueInfos(mid, todayStr()).reduce((s,d)=>s+(d.fullySettled?0:d.totalDue),0);
  const nextDue = loans.filter(l=>loanOutstanding(l.id).principal>0.5).map(l=>l.nextDueDate).filter(Boolean).sort()[0]||'';
  return {m, rows:rows.slice(-12), savings:memberSavingsBalance(mid), loanBal, due, nextDue};
}
function passbookText(mid){
  const p = passbookData(mid); if(!p) return '';
  const L = [];
  L.push('*'+(DB.profile.name||'SHG')+'*');
  L.push(stT('Passbook of','पासबुक:','ਪਾਸਬੁੱਕ:')+' *'+p.m.name+'* — '+fmtDate(todayStr()));
  L.push('');
  L.push('💰 '+stT('Savings balance','बचत शेष','ਬੱਚਤ ਬਕਾਇਆ')+': '+rupee(p.savings));
  L.push('🏦 '+stT('Loan balance','ऋण शेष','ਕਰਜ਼ਾ ਬਕਾਇਆ')+': '+rupee(p.loanBal));
  if(p.due>0.5) L.push('⚠ '+stT('Due now','अभी देय','ਹੁਣ ਦੇਣਯੋਗ')+': '+rupee(p.due));
  if(p.nextDue) L.push('📅 '+stT('Next instalment','अगली किस्त','ਅਗਲੀ ਕਿਸ਼ਤ')+': '+fmtDate(p.nextDue));
  if(p.rows.length){ L.push(''); L.push(stT('Last entries','पिछली प्रविष्टियाँ','ਪਿਛਲੀਆਂ ਐਂਟਰੀਆਂ')+':'); p.rows.forEach(r=>L.push(fmtDate(r.date)+'  '+pick3(r.k)+'  '+r.sign+rupee(r.amt))); }
  return L.join('\n');
}
function passbookCanvas(mid){
  const p = passbookData(mid); if(!p || typeof document==='undefined') return null;
  const W=900, rowH=46, H=330+Math.max(1,p.rows.length)*rowH+90;
  const cv = document.createElement('canvas'); cv.width=W; cv.height=H; const g = cv.getContext('2d'); if(!g) return null;
  const F = "'Noto Sans','Mukta','Noto Sans Devanagari','Noto Sans Gurmukhi',Arial,sans-serif";
  g.fillStyle='#fff'; g.fillRect(0,0,W,H);
  g.fillStyle='#0f766e'; g.fillRect(0,0,W,110);
  g.fillStyle='#fff'; g.font='bold 38px '+F; g.fillText((DB.profile.name||'SHG').slice(0,34),30,52);
  g.font='24px '+F; g.fillText(stT('Member Passbook','सदस्य पासबुक','ਮੈਂਬਰ ਪਾਸਬੁੱਕ')+' · '+fmtDate(todayStr()),30,92);
  g.fillStyle='#111'; g.font='bold 34px '+F; g.fillText(p.m.name,30,162);
  g.font='22px '+F; g.fillStyle='#555'; g.fillText(p.m.id,30,194);
  const box=(x,label,val,col)=>{ g.fillStyle=col; g.fillRect(x,215,410,86); g.fillStyle='#fff'; g.font='22px '+F; g.fillText(label,x+16,247); g.font='bold 32px '+F; g.fillText(val,x+16,286); };
  box(30, stT('Savings','बचत','ਬੱਚਤ'), rupee(p.savings), '#15803d'); box(460, stT('Loan balance','ऋण शेष','ਕਰਜ਼ਾ ਬਕਾਇਆ'), rupee(p.loanBal), '#b45309');
  let y=345; g.fillStyle='#e5e7eb'; g.fillRect(30,y-30,840,38); g.fillStyle='#111'; g.font='bold 22px '+F;
  g.fillText(stT('Date','तारीख','ਮਿਤੀ'),40,y-4); g.fillText(stT('Entry','प्रविष्टि','ਐਂਟਰੀ'),210,y-4); g.fillText(stT('Amount','राशि','ਰਕਮ'),700,y-4);
  g.font='22px '+F;
  p.rows.forEach(r=>{ y+=rowH; g.fillStyle='#111'; g.fillText(fmtDate(r.date),40,y-6); g.fillText(pick3(r.k),210,y-6); g.fillStyle=r.sign==='+'?'#15803d':'#b91c1c'; g.fillText(r.sign+rupee(r.amt),700,y-6); g.fillStyle='#e5e7eb'; g.fillRect(30,y+8,840,1); });
  if(!p.rows.length){ y+=rowH; g.fillStyle='#666'; g.fillText('—',40,y-6); }
  g.fillStyle='#666'; g.font='20px '+F;
  if(p.due>0.5){ g.fillStyle='#b91c1c'; g.fillText('⚠ '+stT('Due now','अभी देय','ਹੁਣ ਦੇਣਯੋਗ')+': '+rupee(p.due)+(p.nextDue?'   ·   '+stT('Next instalment','अगली किस्त','ਅਗਲੀ ਕਿਸ਼ਤ')+': '+fmtDate(p.nextDue):''),30,H-34); }
  else if(p.nextDue){ g.fillText(stT('Next instalment','अगली किस्त','ਅਗਲੀ ਕਿਸ਼ਤ')+': '+fmtDate(p.nextDue),30,H-34); }
  return cv;
}
function waNumber(m){ const d=String((m&&(m.mobile||m.phone))||'').replace(/\D/g,''); return d.length===10?'91'+d:(d.length>=11?d:''); }
function passbookSendText(mid){
  const p = passbookData(mid); if(!p) return; const txt = passbookText(mid), n = waNumber(p.m);
  logAudit('PASSBOOK_SHARED','Passbook text shared for '+p.m.name);
  window.open('https://wa.me/'+n+'?text='+encodeURIComponent(txt), '_blank');
}
function passbookPicture(mid, mode){
  const cv = passbookCanvas(mid); const p = passbookData(mid); if(!cv||!p){ alert('Picture could not be made on this device. Use "Send text".'); return; }
  const fname = 'Passbook-'+p.m.name.replace(/\W+/g,'_')+'-'+todayStr()+'.png';
  if(mode==='view'){ openModal(`<button class="close" onclick="closeModal()">×</button><img src="${cv.toDataURL('image/png')}" style="width:100%;border:1px solid #ccc">`); return; }
  cv.toBlob(blob=>{
    if(!blob) return;
    try{
      const f = new File([blob], fname, {type:'image/png'});
      if(mode==='share' && navigator.canShare && navigator.canShare({files:[f]})){ navigator.share({files:[f], title:p.m.name, text:passbookText(mid)}).catch(()=>{}); logAudit('PASSBOOK_SHARED','Passbook picture shared for '+p.m.name); return; }
    }catch(e){}
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href=url; a.download=fname; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(()=>URL.revokeObjectURL(url),2000);
    if(mode==='share') alert(stT('Picture saved. Open WhatsApp and attach it from your gallery.','तस्वीर सेव हो गई। व्हाट्सऐप खोलकर गैलरी से भेजें।','ਤਸਵੀਰ ਸੇਵ ਹੋ ਗਈ। ਵਟਸਐਪ ਖੋਲ੍ਹ ਕੇ ਗੈਲਰੀ ਤੋਂ ਭੇਜੋ।'));
  },'image/png');
}
function viewPassbooks(){
  let html = `<div class="section-title"><h2>📱 ${esc(stT('WhatsApp Passbook','व्हाट्सऐप पासबुक','ਵਟਸਐਪ ਪਾਸਬੁੱਕ'))}</h2></div>
   <p class="hint">${esc(stT('Each member gets her own savings and loan picture. Press "Send picture" and choose WhatsApp.','हर सदस्य को उसकी अपनी बचत और ऋण की तस्वीर मिलती है। "तस्वीर भेजें" दबाकर व्हाट्सऐप चुनें।','ਹਰ ਮੈਂਬਰ ਨੂੰ ਉਸਦੀ ਆਪਣੀ ਬੱਚਤ ਅਤੇ ਕਰਜ਼ੇ ਦੀ ਤਸਵੀਰ ਮਿਲਦੀ ਹੈ। "ਤਸਵੀਰ ਭੇਜੋ" ਦਬਾ ਕੇ ਵਟਸਐਪ ਚੁਣੋ।'))}</p>`;
  if(!activeMembers().length) return html+`<div class="card">${esc(stT('Add members first.','पहले सदस्य जोड़ें।','ਪਹਿਲਾਂ ਮੈਂਬਰ ਜੋੜੋ।'))}</div>`;
  html += activeMembers().map(m=>{ const p=passbookData(m.id);
    return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(m.name)}</b><div class="hint">${esc(stT('Savings','बचत','ਬੱਚਤ'))} ${rupee(p.savings)} · ${esc(stT('Loan','ऋण','ਕਰਜ਼ਾ'))} ${rupee(p.loanBal)}${waNumber(m)?'':' · <span style="color:#b45309">'+esc(stT('no mobile number','मोबाइल नंबर नहीं','ਮੋਬਾਈਲ ਨੰਬਰ ਨਹੀਂ'))+'</span>'}</div></div>
      <div class="row"><button class="btn small" onclick="passbookPicture('${m.id}','share')">📤 ${esc(stT('Send picture','तस्वीर भेजें','ਤਸਵੀਰ ਭੇਜੋ'))}</button>
      <button class="btn small secondary" onclick="passbookSendText('${m.id}')">💬 ${esc(stT('Send text','संदेश भेजें','ਸੁਨੇਹਾ ਭੇਜੋ'))}</button>
      <button class="btn small secondary" onclick="passbookPicture('${m.id}','view')">👁</button>
      <button class="btn small secondary" onclick="passbookPicture('${m.id}','save')">⬇</button></div></div></div>`; }).join('');
  return html;
}

/* ---------- 4. Voice / typed meeting entry ---------- */
const VOICE = {text:'', rows:[], unmatched:'', date:'', meet:true};
const V_NUM = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,
  'एक':1,'दो':2,'तीन':3,'चार':4,'पाँच':5,'पांच':5,'छह':6,'छः':6,'सात':7,'आठ':8,'नौ':9,'दस':10,'बीस':20,'तीस':30,'चालीस':40,'पचास':50,'साठ':60,'सत्तर':70,'अस्सी':80,'नब्बे':90,
  'ਇੱਕ':1,'ਦੋ':2,'ਤਿੰਨ':3,'ਚਾਰ':4,'ਪੰਜ':5,'ਛੇ':6,'ਸੱਤ':7,'ਅੱਠ':8,'ਨੌਂ':9,'ਦਸ':10,'ਵੀਹ':20,'ਤੀਹ':30,'ਚਾਲੀ':40,'ਪੰਜਾਹ':50,'ਸੱਠ':60,'ਸੱਤਰ':70,'ਅੱਸੀ':80,'ਨੱਬੇ':90};
const V_MULT = {hundred:100,'सौ':100,'ਸੌ':100,thousand:1000,'हज़ार':1000,'हजार':1000,'ਹਜ਼ਾਰ':1000};
function voiceAmount(s){
  const dm = s.match(/(\d[\d,]*(?:\.\d+)?)/); if(dm) return Number(dm[1].replace(/,/g,''));
  let total=0, cur=0, hit=false;
  s.toLowerCase().split(/[\s,.]+/).forEach(w=>{
    if(V_MULT[w]!==undefined){ hit=true; if(V_MULT[w]===1000){ total+=(cur||1)*1000; cur=0; } else cur=(cur||1)*100; }
    else if(V_NUM[w]!==undefined){ hit=true; cur+=V_NUM[w]; }
  });
  return hit ? total+cur : 0;
}
const V_TYPE = [
  ['Repayment',['repay','repaid','repayment','returned','return','wapas','vapas','वापस','चुकाया','ਵਾਪਸ','ਮੋੜਿਆ','किस्त','kist','instalment','installment']],
  ['LoanGiven',['loan given','new loan','loan','ऋण दिया','लोन','कर्ज','ਕਰਜ਼ਾ','ਲੋਨ']],
  ['Fine',['fine','penalty','जुर्माना','ਜੁਰਮਾਨਾ']],
  ['Expense',['expense','kharch','खर्च','ਖਰਚ','ਖ਼ਰਚ']],
  ['Withdrawal',['withdraw','withdrawal','निकासी','निकाले','ਨਿਕਾਸੀ']],
  ['Savings',['saving','savings','save','deposit','jama','bachat','बचत','जमा','ਬੱਚਤ','ਜਮ੍ਹਾਂ']]
];
function voiceType(seg){
  const s = seg.toLowerCase(), hit = {};
  V_TYPE.forEach(([t,ws])=>ws.forEach(w=>{ const i=s.indexOf(w); if(i>=0 && (hit[t]===undefined || i<hit[t])) hit[t]=i; }));
  if(hit.Repayment!==undefined) return 'Repayment';
  let best=null; Object.keys(hit).forEach(t=>{ if(best===null || hit[t]<hit[best]) best=t; });
  if(best===null){ for(const w of s.split(/\s+/)){ const t=deNormType(w); if(t) return t; } }
  return best||'Savings';
}
function voiceParse(text){
  const low = text.toLowerCase(), members = activeMembers(), found = [];
  const firstCount = {}; members.forEach(m=>{ const f=(m.name||'').trim().toLowerCase().split(/\s+/)[0]; firstCount[f]=(firstCount[f]||0)+1; });
  members.forEach(m=>{
    const full=(m.name||'').trim().toLowerCase(); if(!full) return;
    let i = low.indexOf(full), len=full.length;
    if(i<0){ const f=full.split(/\s+/)[0]; if(f.length>=3 && firstCount[f]===1){ i=low.indexOf(f); len=f.length; } }
    if(i>=0) found.push({m, i, len});
  });
  found.sort((a,b)=>a.i-b.i || b.len-a.len);
  const kept=[]; found.forEach(f=>{ if(!kept.some(k=>f.i<k.i+k.len && k.i<f.i+f.len)) kept.push(f); });
  const rows=[]; let unmatched = kept.length? text.slice(0,kept[0].i).trim() : text.trim();
  kept.forEach((f,idx)=>{
    const end = idx+1<kept.length ? kept[idx+1].i : text.length;
    const seg = text.slice(f.i+f.len, end);
    const amt = voiceAmount(seg);
    rows.push({memberId:f.m.id, name:f.m.name, type:voiceType(seg), amount:amt||'', interest:'', heard:seg.trim()});
  });
  return {rows, unmatched};
}
function voiceUnderstand(){
  const ta = document.getElementById('voiceText'); if(ta) VOICE.text = ta.value;
  const r = voiceParse(VOICE.text||''); VOICE.rows = r.rows; VOICE.unmatched = r.unmatched; render();
}
function voiceListen(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ alert(stT('Voice is not supported on this phone. Please type in the box.','इस फ़ोन में आवाज़ काम नहीं करती। कृपया डिब्बे में लिखें।','ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਆਵਾਜ਼ ਕੰਮ ਨਹੀਂ ਕਰਦੀ। ਕਿਰਪਾ ਕਰਕੇ ਡੱਬੇ ਵਿੱਚ ਲਿਖੋ।')); return; }
  try{
    const rec = new SR(); rec.lang = speechLang(); rec.interimResults=false; rec.continuous=true; rec.maxAlternatives=1;
    rec.onresult = e=>{ let t=''; for(let i=e.resultIndex;i<e.results.length;i++) t+=e.results[i][0].transcript+' '; const ta=document.getElementById('voiceText'); if(ta){ ta.value=(ta.value?ta.value+' ':'')+t.trim(); VOICE.text=ta.value; } };
    rec.onerror=()=>{}; rec.start();
    const b=document.getElementById('voiceStop'); if(b){ b.style.display='inline-block'; b.onclick=()=>{ try{rec.stop();}catch(e){} b.style.display='none'; }; }
  }catch(e){ alert('Could not start voice: '+e.message); }
}
function voiceEdit(i,field,val){ if(VOICE.rows[i]) VOICE.rows[i][field] = val; }
function voiceRemove(i){ VOICE.rows.splice(i,1); render(); }
function voiceRowsForUpload(){
  const date = VOICE.date||todayStr();
  return VOICE.rows.map(r=>({Date:date, EntryType:r.type, MemberID:r.memberId, MemberName:r.name, LoanRef:'', Amount:String(r.amount||''), InterestAmount:String(r.interest||''), Mode:'Cash', Category:r.type==='Expense'?'Other':'', InterestRate:'', Instalments:'', Frequency:'', Purpose:'', Source:'', Narration:'Voice entry: '+(r.heard||'')}));
}
function voiceCheck(){ return deRun(voiceRowsForUpload(), {makeMeetings:VOICE.meet}, false); }
function voicePost(){
  const dEl = document.getElementById('voiceDate'); if(dEl && dEl.value) VOICE.date=dEl.value;
  const r = deRun(voiceRowsForUpload(), {makeMeetings:VOICE.meet}, true);
  if(!r.committed){ flash('error', stT('Nothing was posted: ','कुछ दर्ज नहीं हुआ: ','ਕੁਝ ਦਰਜ ਨਹੀਂ ਹੋਇਆ: ')+(r.errors.slice(0,3).map(e=>e.msg).join(' | ')||'check the rows')); render(); return; }
  logAudit('VOICE_ENTRY','Voice/typed entry posted: '+r.posted+' entries');
  saveDB(); VOICE.rows=[]; VOICE.text=''; VOICE.unmatched='';
  flash('ok', r.posted+' '+stT('entries posted. Books are updated.','प्रविष्टियाँ दर्ज हुईं। बहियाँ अपडेट हो गईं।','ਐਂਟਰੀਆਂ ਦਰਜ ਹੋਈਆਂ। ਬਹੀਆਂ ਅੱਪਡੇਟ ਹੋ ਗਈਆਂ।')); render();
}
function viewVoiceEntry(){
  const types = ['Savings','Repayment','LoanGiven','Fine','Expense','Withdrawal'];
  const tl = {Savings:['Savings','बचत','ਬੱਚਤ'],Repayment:['Loan repayment','ऋण वापसी','ਕਰਜ਼ਾ ਵਾਪਸੀ'],LoanGiven:['New loan','नया ऋण','ਨਵਾਂ ਕਰਜ਼ਾ'],Fine:['Fine','जुर्माना','ਜੁਰਮਾਨਾ'],Expense:['Expense','खर्च','ਖਰਚ'],Withdrawal:['Withdrawal','निकासी','ਨਿਕਾਸੀ']};
  let html = `<div class="section-title"><h2>🎤 ${esc(stT('Speak the Meeting','बोलकर बैठक भरें','ਬੋਲ ਕੇ ਮੀਟਿੰਗ ਭਰੋ'))}</h2></div>
   <div class="msg info">${esc(stT('Press the microphone and say it like this: "Sunita Devi 200 savings, Meena Kumari 1000 repayment". Or type it. You will see every entry first and can correct it before anything is posted.','माइक दबाकर ऐसे बोलें: "सुनीता देवी 200 बचत, मीना कुमारी 1000 वापसी"। या लिखें। कुछ दर्ज होने से पहले हर प्रविष्टि दिखेगी और आप सुधार सकते हैं।','ਮਾਈਕ ਦਬਾ ਕੇ ਇਸ ਤਰ੍ਹਾਂ ਬੋਲੋ: "ਸੁਨੀਤਾ ਦੇਵੀ 200 ਬੱਚਤ, ਮੀਨਾ ਕੁਮਾਰੀ 1000 ਵਾਪਸੀ"। ਜਾਂ ਲਿਖੋ। ਕੁਝ ਦਰਜ ਹੋਣ ਤੋਂ ਪਹਿਲਾਂ ਹਰ ਐਂਟਰੀ ਦਿਸੇਗੀ ਅਤੇ ਤੁਸੀਂ ਠੀਕ ਕਰ ਸਕਦੇ ਹੋ।'))}</div>
   <div class="card"><div class="row"><button class="btn" onclick="voiceListen()">🎤 ${esc(stT('Speak','बोलें','ਬੋਲੋ'))}</button><button class="btn secondary" id="voiceStop" style="display:none">⏹ ${esc(stT('Stop','रुकें','ਰੁਕੋ'))}</button></div>
   <textarea id="voiceText" style="width:100%;height:90px;margin-top:8px" placeholder="Sunita Devi 200 savings, Meena Kumari 1000 repayment">${esc(VOICE.text)}</textarea>
   <div class="row" style="margin-top:6px"><button class="btn" onclick="voiceUnderstand()">${esc(stT('Understand','समझें','ਸਮਝੋ'))}</button><button class="btn secondary" onclick="VOICE.text='';VOICE.rows=[];VOICE.unmatched='';render()">${esc(stT('Clear','मिटाएँ','ਮਿਟਾਓ'))}</button></div></div>`;
  if(VOICE.rows.length){
    const chk = voiceCheck();
    html += `<div class="card"><h3 style="margin-top:0">${esc(stT('Check before posting','दर्ज करने से पहले जाँचें','ਦਰਜ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਜਾਂਚੋ'))}</h3>
      <div class="field"><label>${esc(stT('Date','तारीख','ਮਿਤੀ'))}</label><input type="date" id="voiceDate" value="${esc(VOICE.date||todayStr())}" max="${todayStr()}" onchange="VOICE.date=this.value;render()"></div>
      <div style="overflow-x:auto"><table class="tbl"><tr><th>${esc(stT('Member','सदस्य','ਮੈਂਬਰ'))}</th><th>${esc(stT('Entry','प्रविष्टि','ਐਂਟਰੀ'))}</th><th>${esc(stT('Amount','राशि','ਰਕਮ'))}</th><th>${esc(stT('Interest','ब्याज','ਵਿਆਜ'))}</th><th></th></tr>`+
      VOICE.rows.map((r,i)=>`<tr><td>${esc(r.name)}<div class="hint">“${esc(r.heard)}”</div></td>
        <td><select style="min-width:120px" onchange="voiceEdit(${i},'type',this.value);render()">${types.map(t=>`<option value="${t}" ${r.type===t?'selected':''}>${esc(pick3(tl[t]))}</option>`).join('')}</select></td>
        <td><input type="number" min="0" style="width:90px" value="${esc(r.amount)}" onchange="voiceEdit(${i},'amount',this.value);render()"></td>
        <td>${r.type==='Repayment'?`<input type="number" min="0" style="width:80px" value="${esc(r.interest)}" onchange="voiceEdit(${i},'interest',this.value);render()">`:''}</td>
        <td><button class="btn small secondary" onclick="voiceRemove(${i})">✕</button></td></tr>`).join('')+`</table></div>`;
    if(VOICE.unmatched) html += `<div class="msg amber">${esc(stT('Not understood (no member name found): ','समझ नहीं आया (सदस्य का नाम नहीं मिला): ','ਸਮਝ ਨਹੀਂ ਆਇਆ (ਮੈਂਬਰ ਦਾ ਨਾਮ ਨਹੀਂ ਮਿਲਿਆ): '))}${esc(VOICE.unmatched)}</div>`;
    if(chk.errors.length) html += `<div class="msg err">${chk.errors.map(e=>esc(e.msg)).join('<br>')}</div>`;
    html += `<label style="display:block;margin:8px 0"><input type="checkbox" ${VOICE.meet?'checked':''} onchange="VOICE.meet=this.checked"> ${esc(stT('Also make a meeting record for this date','इस तारीख की बैठक का रिकॉर्ड भी बनाएँ','ਇਸ ਮਿਤੀ ਦਾ ਮੀਟਿੰਗ ਰਿਕਾਰਡ ਵੀ ਬਣਾਓ'))}</label>
      <button class="btn" ${chk.errors.length?'disabled':''} onclick="voicePost()">✅ ${esc(stT('Post these entries','ये प्रविष्टियाँ दर्ज करें','ਇਹ ਐਂਟਰੀਆਂ ਦਰਜ ਕਰੋ'))}</button></div>`;
  } else if(VOICE.text){
    html += `<div class="msg amber">${esc(stT('No member name was found in what you said. Say the name as it is in the Members list.','आपके बोले में कोई सदस्य का नाम नहीं मिला। नाम वैसे ही बोलें जैसा सदस्य सूची में है।','ਤੁਹਾਡੇ ਬੋਲੇ ਵਿੱਚ ਕੋਈ ਮੈਂਬਰ ਦਾ ਨਾਮ ਨਹੀਂ ਮਿਲਿਆ। ਨਾਮ ਉਸੇ ਤਰ੍ਹਾਂ ਬੋਲੋ ਜਿਵੇਂ ਮੈਂਬਰ ਸੂਚੀ ਵਿੱਚ ਹੈ।'))}</div>`;
  }
  return html;
}

/* ---------- 5. Bank-ready package ---------- */
function monthlyRecord(n){
  const out=[], tx=liveTx(), now=new Date();
  for(let i=n-1;i>=0;i--){
    const d=new Date(now.getFullYear(), now.getMonth()-i, 1), ym=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
    let sav=0,given=0,rep=0,int=0;
    tx.filter(t=>monthKey(t.date)===ym).forEach(t=>{
      if(t.credit==='MEMBER_SAVINGS') sav+=t.amount; else if(t.debit==='MEMBER_SAVINGS') sav-=t.amount;
      if(t.debit==='MEMBER_LOANS') given+=t.amount; if(t.credit==='MEMBER_LOANS') rep+=t.amount; if(t.credit==='INTEREST_INCOME') int+=t.amount;
    });
    const ms = DB.meetings.filter(m=>monthKey(m.date)===ym);
    out.push({ym, sav, given, rep, int, meetings:ms.length});
  }
  return out;
}
function bankPackHTML(){
  const p=DB.profile, hs=loanHealthData(), mem=activeMembers(), rec=monthlyRecord(12);
  let grade=''; try{ const g=computeGrading(monthKey(todayStr())); grade = g.grade||''; }catch(e){}
  const line=(l,v)=>v?`<tr><td style="width:38%"><b>${esc(l)}</b></td><td>${esc(v)}</td></tr>`:'';
  const totSav=mem.reduce((s,m)=>s+memberSavingsBalance(m.id),0), totLoan=hs.reduce((s,h)=>s+h.outstanding,0);
  return `<div class="bankpack"><h2 style="margin:0">${esc(p.name||'SHG')}</h2><div>Bank-ready package · ${fmtDate(todayStr())}</div>
   <h3>1. Group profile</h3><table class="tbl">${line('Village / GP / Block / District',[p.village,p.gp,p.block,p.district,p.state].filter(Boolean).join(', '))}${line('Formation date',p.formationDate?fmtDate(p.formationDate):'')}${line('Federation (VO/CLF)',p.voClf)}${line('Meeting',(p.meetingFrequency||'')+(p.meetingDay?' · '+p.meetingDay:''))}${line('Active members',String(mem.length))}${grade?line('Grade (as worked out by this app)',String(grade)):''}</table>
   <h3>2. Position today</h3><table class="tbl">${line('Cash in hand',rupee(accountBalance('CASH')))}${line('Bank balance',rupee(accountBalance('BANK')))}${line('Total members savings',rupee(totSav))}${line('Loans outstanding with members',rupee(totLoan))}${line('Loans running',String(hs.length))}${line('Badly late loans (red)',String(hs.filter(h=>h.light==='red').length))}</table>
   <h3>3. Last 12 months</h3><table class="tbl"><tr><th>Month</th><th>Meetings</th><th>Savings (net)</th><th>Loans given</th><th>Principal repaid</th><th>Interest paid</th></tr>${rec.map(r=>`<tr><td>${r.ym}</td><td>${r.meetings}</td><td>${rupee(r.sav)}</td><td>${rupee(r.given)}</td><td>${rupee(r.rep)}</td><td>${rupee(r.int)}</td></tr>`).join('')}</table>
   <h3>4. Member-wise position</h3><table class="tbl"><tr><th>Member</th><th>Savings</th><th>Loan balance</th><th>Repayment</th></tr>${mem.map(m=>{ const h=hs.filter(x=>x.member.id===m.id); const bal=h.reduce((s,x)=>s+x.outstanding,0); const worst=h.some(x=>x.light==='red')?'Late':h.some(x=>x.light==='amber')?'Slightly late':(h.length?'Regular':'No loan'); return `<tr><td>${esc(m.name)}</td><td>${rupee(memberSavingsBalance(m.id))}</td><td>${rupee(bal)}</td><td>${worst}</td></tr>`; }).join('')}</table>
   <p style="margin-top:30px">President: ____________________ &nbsp;&nbsp; Secretary: ____________________ &nbsp;&nbsp; Date: ____________</p>
   <p class="hint">Prepared from the group's own books by SHG SmartSakhi. Attach the Bank Loan Application and member KYC as required by the branch.</p></div>`;
}
function bankPackText(){
  const hs=loanHealthData(), mem=activeMembers();
  return [(DB.profile.name||'SHG')+' — Bank summary '+fmtDate(todayStr()),'Members: '+mem.length,'Savings: '+rupee(mem.reduce((s,m)=>s+memberSavingsBalance(m.id),0)),'Loans outstanding: '+rupee(hs.reduce((s,h)=>s+h.outstanding,0)),'Cash: '+rupee(accountBalance('CASH'))+' · Bank: '+rupee(accountBalance('BANK')),'Badly late loans: '+hs.filter(h=>h.light==='red').length].join('\n');
}
function bankPackDownload(){
  downloadFile('SHG-Bank-Package-'+todayStr()+'.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bank package</title><style>body{font-family:Arial,sans-serif;max-width:900px;margin:20px auto;padding:0 12px}table{border-collapse:collapse;width:100%;margin:6px 0}td,th{border:1px solid #bbb;padding:5px 8px;text-align:left;font-size:14px}th{background:#eee}.hint{color:#666;font-size:12px}</style>'+bankPackHTML(),'text/html');
}
function viewBankPack(){
  return `<div class="section-title no-print"><h2>🏛 ${esc(stT('Bank-Ready Package','बैंक के लिए तैयार फ़ाइल','ਬੈਂਕ ਲਈ ਤਿਆਰ ਫ਼ਾਈਲ'))}</h2></div>
   <div class="card no-print"><p class="hint" style="margin-top:0">${esc(stT('One page with profile, position, 12-month record and member-wise status. Print it, save it as a file, or send a short summary.','एक पन्ने में प्रोफ़ाइल, स्थिति, 12 महीने का रिकॉर्ड और सदस्यवार स्थिति। छापें, फ़ाइल रखें या छोटा सार भेजें।','ਇੱਕ ਪੰਨੇ ਵਿੱਚ ਪ੍ਰੋਫ਼ਾਈਲ, ਸਥਿਤੀ, 12 ਮਹੀਨਿਆਂ ਦਾ ਰਿਕਾਰਡ ਅਤੇ ਮੈਂਬਰਵਾਰ ਸਥਿਤੀ। ਛਾਪੋ, ਫ਼ਾਈਲ ਰੱਖੋ ਜਾਂ ਛੋਟਾ ਸਾਰ ਭੇਜੋ।'))}</p>
   <div class="row"><button class="btn" onclick="window.print()">🖨 ${esc(stT('Print','छापें','ਛਾਪੋ'))}</button><button class="btn secondary" onclick="bankPackDownload()">⬇ ${esc(stT('Save as file','फ़ाइल रखें','ਫ਼ਾਈਲ ਰੱਖੋ'))}</button><button class="btn secondary" onclick="shareText('Bank summary',bankPackText())">📤 ${esc(stT('Send summary','सार भेजें','ਸਾਰ ਭੇਜੋ'))}</button><button class="btn secondary" onclick="go('bankapp')">${esc(stT('Loan application','ऋण आवेदन','ਕਰਜ਼ਾ ਅਰਜ਼ੀ'))}</button></div></div>
   <div class="card" style="overflow-x:auto">${bankPackHTML()}</div>`;
}

/* ---------- 6. Photo proof and logo ---------- */
function photoList(){ if(!DB.attachments) DB.attachments=[]; return DB.attachments; }
function photoBytes(){ return photoList().reduce((s,a)=>s+(a.data||'').length,0)+(DB.settings.logo||'').length; }
function shrinkImage(file, maxSide, q, cb){
  const fr = new FileReader();
  fr.onload = ()=>{ const im = new Image(); im.onload = ()=>{ const k=Math.min(1, maxSide/Math.max(im.width,im.height)); const cv=document.createElement('canvas'); cv.width=Math.round(im.width*k); cv.height=Math.round(im.height*k); cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height); cb(cv.toDataURL('image/jpeg',q)); }; im.onerror=()=>alert('This picture could not be read.'); im.src=fr.result; };
  fr.readAsDataURL(file);
}
function photoAdd(rec){
  const a = Object.assign({id:nextId('PH'), date:todayStr(), kind:'Other', memberId:'', note:'', at:nowStamp(), by:DB.settings.currentUserName}, rec);
  photoList().unshift(a); logAudit('PHOTO_ADDED','Proof photo added ('+a.kind+')'); saveDB(); return a;
}
function photoDelete(id){ if(!confirm('Delete this photo?')) return; DB.attachments = photoList().filter(a=>a.id!==id); logAudit('PHOTO_DELETED','Proof photo '+id+' deleted'); saveDB(); render(); }
function logoPick(inp){ const f=inp.files&&inp.files[0]; if(!f) return; shrinkImage(f,260,0.8,data=>{ DB.settings.logo=data; logAudit('LOGO_SET','Group logo set'); saveDB(); render(); }); }
function logoRemove(){ DB.settings.logo=''; saveDB(); render(); }
function printLogoHTML(){ return DB.settings && DB.settings.logo ? `<div class="printlogo"><img src="${DB.settings.logo}"><b>${esc(DB.profile.name||'')}</b></div>` : ''; }

/* ---------- 7. Practice mode ---------- */
function practiceStart(){
  if(PRACTICE.on) return;
  if(!confirm(stT('Practice mode uses sample data. Nothing you do is saved and your real books are not touched. Start?','अभ्यास मोड में नमूना डेटा होता है। आप जो भी करें वह सेव नहीं होगा और असली बहियाँ नहीं छुई जातीं। शुरू करें?','ਅਭਿਆਸ ਮੋਡ ਵਿੱਚ ਨਮੂਨਾ ਡੇਟਾ ਹੁੰਦਾ ਹੈ। ਜੋ ਵੀ ਕਰੋ ਉਹ ਸੇਵ ਨਹੀਂ ਹੋਵੇਗਾ ਅਤੇ ਅਸਲੀ ਬਹੀਆਂ ਨਹੀਂ ਛੂਹੀਆਂ ਜਾਂਦੀਆਂ। ਸ਼ੁਰੂ ਕਰੀਏ?'))) return;
  PRACTICE.saved = JSON.stringify(DB); PRACTICE.on = true;
  const keep = {language:DB.settings.language, easyMode:DB.settings.easyMode, textScale:DB.settings.textScale};
  DB = freshDB(); Object.assign(DB.settings, keep); seedDemoDataCore();
  ROUTE='dashboard'; render();
}
function practiceStop(){
  if(!PRACTICE.on) return;
  DB = JSON.parse(PRACTICE.saved); PRACTICE.saved=null; PRACTICE.on=false; ROUTE='dashboard'; render();
}
function practiceBannerHTML(){
  return PRACTICE.on ? `<div class="msg amber no-print" style="position:sticky;top:0;z-index:50;font-weight:700">🧪 ${esc(stT('PRACTICE MODE — nothing is saved.','अभ्यास मोड — कुछ भी सेव नहीं हो रहा।','ਅਭਿਆਸ ਮੋਡ — ਕੁਝ ਵੀ ਸੇਵ ਨਹੀਂ ਹੋ ਰਿਹਾ।'))} <button class="btn small" onclick="practiceStop()">${esc(stT('Back to my real books','अपनी असली बहियों पर लौटें','ਆਪਣੀਆਂ ਅਸਲੀ ਬਹੀਆਂ ਤੇ ਮੁੜੋ'))}</button></div>` : '';
}
function viewPractice(){ return `<div class="section-title"><h2>🧪 ${esc(stT('Practice mode','अभ्यास मोड','ਅਭਿਆਸ ਮੋਡ'))}</h2></div>`+practiceCard()+`<div class="card hint">${esc(stT('Practice uses sample members and loans. Whatever you do is never saved, and your real books stay safe. Tap the orange bar at the top to come back.','अभ्यास में नमूना सदस्य और ऋण होते हैं। आप जो भी करें वह कभी सेव नहीं होता और आपकी असली बहियाँ सुरक्षित रहती हैं। वापस आने के लिए ऊपर की नारंगी पट्टी दबाएँ।','ਅਭਿਆਸ ਵਿੱਚ ਨਮੂਨਾ ਮੈਂਬਰ ਅਤੇ ਕਰਜ਼ੇ ਹੁੰਦੇ ਹਨ। ਜੋ ਵੀ ਕਰੋ ਉਹ ਕਦੇ ਸੇਵ ਨਹੀਂ ਹੁੰਦਾ ਅਤੇ ਤੁਹਾਡੀਆਂ ਅਸਲੀ ਬਹੀਆਂ ਸੁਰੱਖਿਅਤ ਰਹਿੰਦੀਆਂ ਹਨ। ਵਾਪਸ ਆਉਣ ਲਈ ਉੱਪਰ ਨਾਰੰਗੀ ਪੱਟੀ ਦਬਾਓ।'))}</div>`; }
function practiceCard(){
  return `<div class="card" style="border-left:4px solid #7c3aed;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b>🧪 ${esc(stT('Practice mode','अभ्यास मोड','ਅਭਿਆਸ ਮੋਡ'))}</b><div class="hint">${esc(stT('Try a full meeting on sample data. Nothing is saved.','नमूना डेटा पर पूरी बैठक आज़माएँ। कुछ भी सेव नहीं होता।','ਨਮੂਨਾ ਡੇਟਾ ਤੇ ਪੂਰੀ ਮੀਟਿੰਗ ਅਜ਼ਮਾਓ। ਕੁਝ ਵੀ ਸੇਵ ਨਹੀਂ ਹੁੰਦਾ।'))}</div></div><button class="btn" style="background:#7c3aed" onclick="practiceStart()">${esc(stT('Start practice','अभ्यास शुरू करें','ਅਭਿਆਸ ਸ਼ੁਰੂ ਕਰੋ'))}</button></div>`;
}

/* ---------- 8. Group-to-group comparison (for VO / CLF / block staff) ---------- */
const CMP = {rows:[], errors:[]};
function cmpSummarise(data, fname){
  const keep = DB; DB = data;
  try{
    try{ migrateDB(); }catch(e){}
    const mem = activeMembers(), hs = loanHealthData();
    const last = DB.meetings.map(m=>m.date).filter(Boolean).sort().pop()||'';
    return {file:fname, name:DB.profile.name||fname, members:mem.length, savings:mem.reduce((s,m)=>s+memberSavingsBalance(m.id),0), loanOut:hs.reduce((s,h)=>s+h.outstanding,0),
      red:hs.filter(h=>h.light==='red').length, amber:hs.filter(h=>h.light==='amber').length, loans:hs.length, lastMeeting:last, daysSince:last?stDiff(last,todayStr()):null,
      lastBackup:DB.settings.lastBackupAt?DB.settings.lastBackupAt.slice(0,10):'', cash:accountBalance('CASH'), bank:accountBalance('BANK'), meetings90:DB.meetings.filter(m=>m.date>=stAddDays(todayStr(),-90)).length};
  } finally { DB = keep; }
}
function cmpScore(r){ return (r.red*3 + r.amber + ((r.daysSince===null||r.daysSince>45)?2:0)); }
function cmpLoad(inp){
  const files = Array.from(inp.files||[]); CMP.rows=[]; CMP.errors=[]; let left=files.length; if(!left) return;
  files.forEach(f=>{ const fr=new FileReader(); fr.onload=()=>{ try{ const d=JSON.parse(fr.result); if(!d.members||!d.transactions) throw new Error('not a backup'); CMP.rows.push(cmpSummarise(d,f.name)); }catch(e){ CMP.errors.push(f.name+': '+e.message); } if(--left===0){ CMP.rows.sort((a,b)=>cmpScore(b)-cmpScore(a)); render(); } }; fr.readAsText(f); });
}
function cmpCSV(){ const h=['Group','Members','Savings','LoanOutstanding','LoansRunning','RedLoans','AmberLoans','LastMeeting','LastBackup']; downloadFile('group-comparison-'+todayStr()+'.csv',[h.join(',')].concat(CMP.rows.map(r=>[r.name,r.members,r.savings,r.loanOut,r.loans,r.red,r.amber,r.lastMeeting,r.lastBackup].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(','))).join('\n'),'text/csv'); }
function viewCompare(){
  let html = `<div class="section-title"><h2>📊 ${esc(stT('Compare Groups','समूहों की तुलना','ਸਮੂਹਾਂ ਦੀ ਤੁਲਨਾ'))}</h2></div>
   <div class="card"><p class="hint" style="margin-top:0">${esc(stT('For VO, CLF and block staff: choose the backup files (.json) of many groups. Nothing is uploaded anywhere and your own books are not changed. Groups that need a visit come first.','VO, CLF और ब्लॉक स्टाफ़ के लिए: कई समूहों की बैकअप फ़ाइलें (.json) चुनें। कुछ भी कहीं अपलोड नहीं होता और आपकी अपनी बहियाँ नहीं बदलतीं। जिन समूहों में जाना ज़रूरी है वे ऊपर आते हैं।','VO, CLF ਅਤੇ ਬਲਾਕ ਸਟਾਫ਼ ਲਈ: ਕਈ ਸਮੂਹਾਂ ਦੀਆਂ ਬੈਕਅੱਪ ਫ਼ਾਈਲਾਂ (.json) ਚੁਣੋ। ਕੁਝ ਵੀ ਕਿਤੇ ਅੱਪਲੋਡ ਨਹੀਂ ਹੁੰਦਾ ਅਤੇ ਤੁਹਾਡੀਆਂ ਆਪਣੀਆਂ ਬਹੀਆਂ ਨਹੀਂ ਬਦਲਦੀਆਂ। ਜਿਨ੍ਹਾਂ ਸਮੂਹਾਂ ਕੋਲ ਜਾਣਾ ਜ਼ਰੂਰੀ ਹੈ ਉਹ ਉੱਪਰ ਆਉਂਦੇ ਹਨ।'))}</p>
   <input type="file" accept=".json,application/json" multiple onchange="cmpLoad(this)"></div>`;
  if(CMP.errors.length) html += `<div class="msg err">${CMP.errors.map(esc).join('<br>')}</div>`;
  if(CMP.rows.length){
    html += `<div class="card" style="overflow:auto"><table class="tbl"><tr><th></th><th>${esc(stT('Group','समूह','ਸਮੂਹ'))}</th><th>${esc(stT('Members','सदस्य','ਮੈਂਬਰ'))}</th><th>${esc(stT('Savings','बचत','ਬੱਚਤ'))}</th><th>${esc(stT('Loans out','बकाया ऋण','ਬਕਾਇਆ ਕਰਜ਼ਾ'))}</th><th>🔴</th><th>🟡</th><th>${esc(stT('Last meeting','पिछली बैठक','ਪਿਛਲੀ ਮੀਟਿੰਗ'))}</th><th>${esc(stT('Last backup','पिछला बैकअप','ਪਿਛਲਾ ਬੈਕਅੱਪ'))}</th></tr>`+
      CMP.rows.map(r=>{ const s=cmpScore(r); const l=s>=5?'red':s>=2?'amber':'green'; return `<tr><td>${lightDot(l)}</td><td><b>${esc(r.name)}</b></td><td>${r.members}</td><td>${rupee(r.savings)}</td><td>${rupee(r.loanOut)}</td><td>${r.red}</td><td>${r.amber}</td><td>${r.lastMeeting?fmtDate(r.lastMeeting):'—'}${r.daysSince!==null?' ('+r.daysSince+'d)':''}</td><td>${r.lastBackup?fmtDate(r.lastBackup):'—'}</td></tr>`; }).join('')+`</table><button class="btn secondary" onclick="cmpCSV()">⬇ CSV</button></div>`;
  }
  return html;
}

/* ---------- 9. Year in review ---------- */
let YR_START = '';
function yearRange(){
  const cur = fyStart(); const s = YR_START || cur; const e = new Date(s+'T00:00:00'); e.setFullYear(e.getFullYear()+1); e.setDate(e.getDate()-1);
  return {from:s, to:e.toISOString().slice(0,10), cur};
}
function yearData(from,to){
  const tx = liveTx().filter(t=>t.date>=from && t.date<=to), mem = activeMembers(), per = {};
  mem.forEach(m=>per[m.id]={m, sav:0, loan:0, rep:0, int:0});
  let sav=0,given=0,rep=0,int=0,fine=0;
  tx.forEach(t=>{
    const p = per[t.memberId];
    if(t.credit==='MEMBER_SAVINGS'){ sav+=t.amount; if(p) p.sav+=t.amount; }
    else if(t.debit==='MEMBER_SAVINGS'){ sav-=t.amount; if(p) p.sav-=t.amount; }
    if(t.debit==='MEMBER_LOANS'){ given+=t.amount; if(p) p.loan+=t.amount; }
    if(t.credit==='MEMBER_LOANS'){ rep+=t.amount; if(p) p.rep+=t.amount; }
    if(t.credit==='INTEREST_INCOME'){ int+=t.amount; if(p) p.int+=t.amount; }
  });
  return {sav,given,rep,int, meetings:DB.meetings.filter(m=>m.date>=from&&m.date<=to).length, per:Object.values(per)};
}
function viewYearReview(){
  const r = yearRange(), y = yearData(r.from,r.to), prev = new Date(r.cur+'T00:00:00'); prev.setFullYear(prev.getFullYear()-1);
  const top = y.per.slice().sort((a,b)=>b.sav-a.sav).slice(0,3);
  const big = (l,v)=>`<div class="card"><div class="hint">${esc(l)}</div><b style="font-size:24px">${v}</b></div>`;
  return `<div class="section-title no-print"><h2>🎉 ${esc(stT('Year in Review','साल की झलक','ਸਾਲ ਦੀ ਝਲਕ'))}</h2><span><button class="btn small ${r.from===r.cur?'':'secondary'}" onclick="YR_START='';render()">${esc(stT('This year','यह साल','ਇਹ ਸਾਲ'))}</button> <button class="btn small ${r.from!==r.cur?'':'secondary'}" onclick="YR_START='${prev.toISOString().slice(0,10)}';render()">${esc(stT('Last year','पिछला साल','ਪਿਛਲਾ ਸਾਲ'))}</button> <button class="btn small secondary" onclick="window.print()">🖨</button></span></div>
   <p class="hint">${fmtDate(r.from)} → ${fmtDate(r.to)}</p>
   <div class="grid cols4">${big(stT('Meetings held','बैठकें हुईं','ਮੀਟਿੰਗਾਂ ਹੋਈਆਂ'),y.meetings)}${big(stT('Saved this year','इस साल बचत','ਇਸ ਸਾਲ ਬੱਚਤ'),rupee(y.sav))}${big(stT('Loans given','दिए गए ऋण','ਦਿੱਤੇ ਕਰਜ਼ੇ'),rupee(y.given))}${big(stT('Loans repaid','लौटे ऋण','ਮੁੜੇ ਕਰਜ਼ੇ'),rupee(y.rep))}${big(stT('Interest earned by group','समूह की ब्याज आय','ਸਮੂਹ ਦੀ ਵਿਆਜ ਆਮਦਨ'),rupee(y.int))}</div>
   <div class="card"><h3 style="margin-top:0">🌟 ${esc(stT('Top savers','सबसे अधिक बचत','ਸਭ ਤੋਂ ਵੱਧ ਬੱਚਤ'))}</h3>${top.map((p,i)=>`<div>${['🥇','🥈','🥉'][i]} ${esc(p.m.name)} — ${rupee(p.sav)}</div>`).join('')||'—'}</div>
   <div class="card" style="overflow:auto"><table class="tbl"><tr><th>${esc(stT('Member','सदस्य','ਮੈਂਬਰ'))}</th><th>${esc(stT('Saved','बचत','ਬੱਚਤ'))}</th><th>${esc(stT('Loan taken','ऋण लिया','ਕਰਜ਼ਾ ਲਿਆ'))}</th><th>${esc(stT('Repaid','लौटाया','ਮੋੜਿਆ'))}</th><th>${esc(stT('Interest paid','ब्याज दिया','ਵਿਆਜ ਦਿੱਤਾ'))}</th></tr>${y.per.map(p=>`<tr><td>${esc(p.m.name)}</td><td>${rupee(p.sav)}</td><td>${rupee(p.loan)}</td><td>${rupee(p.rep)}</td><td>${rupee(p.int)}</td></tr>`).join('')}</table></div>`;
}

/* ============================================================ SMARTSAKHI STAGE 1
   Group health score, Early Warning System, Bank Loan Readiness (configurable), Digital Evidence Register,
   Member Financial Passport, Notifications, Financial Literacy Academy.
   Every figure comes from the existing books (accountBalance / memberSavingsBalance / loanHealthData / runDataQuality).
   Scores are deterministic formulas shown on screen. Nothing here is an official grade or a bank decision. */

/* ---------- Group health score ---------- */
function ssMeetingMonths(n){
  const ms=new Set(DB.meetings.map(m=>monthKey(m.date))), now=new Date(); let hit=0;
  for(let i=0;i<n;i++){ const d=new Date(now.getFullYear(),now.getMonth()-i,1); if(ms.has(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'))) hit++; }
  return hit;
}
function ssMonthsActive(){
  const f=DB.transactions.map(t=>t.date).sort()[0]; if(!f) return 0;
  return Math.max(1, Math.min(6, Math.round(stDiff(f,todayStr())/30)));
}
function dqCounts(){ let r=0,a=0; try{ runDataQuality().forEach(i=>{ if(i.sev==='red') r++; else if(i.sev==='amber') a++; }); }catch(e){} return {red:r,amber:a}; }
function ssHealth(){
  const hs=loanHealthData(), mem=activeMembers(), win=ssMonthsActive()||1, parts=[];
  const mt=ssMeetingMonths(win);
  parts.push({k:'meet', w:25, r:Math.min(1,mt/win), note:`${mt} of last ${win} month(s) had a meeting`, label:['Meetings','बैठकें','ਮੀਟਿੰਗਾਂ']});
  const cut=stAddDays(todayStr(),-60), tx=liveTx();
  const saved=mem.filter(m=>tx.some(t=>t.memberId===m.id && t.credit==='MEMBER_SAVINGS' && t.date>=cut)).length;
  parts.push({k:'sav', w:20, r:mem.length?saved/mem.length:0, note:`${saved} of ${mem.length} members saved in the last 60 days`, label:['Savings','बचत','ਬੱਚਤ']});
  const g=hs.filter(h=>h.light==='green').length, am=hs.filter(h=>h.light==='amber').length;
  parts.push({k:'rep', w:30, r:hs.length?(g+0.5*am)/hs.length:1, note:hs.length?`${g} on track, ${am} slightly late, ${hs.length-g-am} badly late (of ${hs.length} loans)`:'No running internal loans', label:['Loan repayment','ऋण वापसी','ਕਰਜ਼ਾ ਵਾਪਸੀ']});
  const dq=dqCounts(); parts.push({k:'dq', w:15, r:Math.max(0,1-(dq.red*0.34+dq.amber*0.05)), note:`${dq.red} serious and ${dq.amber} minor data checks`, label:['Record quality','रिकॉर्ड की गुणवत्ता','ਰਿਕਾਰਡ ਦੀ ਗੁਣਵੱਤਾ']});
  const cash=accountBalance('CASH'), bank=accountBalance('BANK');
  parts.push({k:'cash', w:10, r:(cash>=0&&bank>=0)?1:0, note:(cash>=0&&bank>=0)?'Cash and bank are not negative':'Cash or bank balance is negative', label:['Cash position','नकद स्थिति','ਨਕਦ ਸਥਿਤੀ']});
  parts.forEach(p=>p.pts=Math.round(p.w*p.r*10)/10);
  const score=Math.round(parts.reduce((s,p)=>s+p.pts,0));
  return {score, parts, band:score>=75?'good':score>=50?'watch':'weak'};
}
function healthBandLabel(b){ return b==='good'?stT('Good','अच्छा','ਚੰਗਾ'):b==='watch'?stT('Needs attention','ध्यान चाहिए','ਧਿਆਨ ਚਾਹੀਦਾ'):stT('Weak','कमज़ोर','ਕਮਜ਼ੋਰ'); }
function healthColor(b){ return b==='good'?'#16a34a':b==='watch'?'#f59e0b':'#dc2626'; }

/* ---------- Early Warning System ---------- */
function earlyWarnings(){
  const W=[], today=todayStr(), hs=loanHealthData(), mem=activeMembers();
  const add=(sev,title,reason,action,go)=>W.push({sev,title,reason,action,go,date:today});
  if(!DB.transactions.length && !DB.meetings.length) return W;
  // meetings
  const freq=DB.profile.meetingFrequency||'Monthly', exp=freq==='Weekly'?7:freq==='Fortnightly'?14:30;
  const dates=DB.meetings.map(m=>m.date).filter(Boolean).sort();
  if(dates.length){
    const since=stDiff(dates[dates.length-1],today);
    if(since>exp*2.5) add('high','No meeting for a long time',`Last meeting was ${since} days ago; the group meets ${freq.toLowerCase()}.`,'Hold a meeting and record it.','meetings');
    else if(since>exp*1.5) add('med','Meeting is late',`Last meeting was ${since} days ago; the group meets ${freq.toLowerCase()}.`,'Fix the next meeting date.','meetings');
    const gaps=[]; for(let i=1;i<dates.length;i++) gaps.push(stDiff(dates[i-1],dates[i]));
    const rec=gaps.slice(-6); if(rec.length>=3 && Math.max(...rec)>exp*2) add('low','Meetings are irregular',`Longest recent gap between meetings was ${Math.max(...rec)} days.`,'Try to keep a fixed day.','meetings');
  } else if(mem.length) add('med','No meeting recorded','Members exist but no meeting is recorded.','Record meetings so savings and attendance are traceable.','meetings');
  // savings trend (3 completed months)
  const rec=monthlyRecord(4).slice(0,3).map(r=>r.sav);
  if(rec.every(v=>v>0) && rec[0]>rec[1] && rec[1]>rec[2] && rec[2]<rec[0]*0.7) add('med','Savings are falling',`Net savings of the last 3 full months: ${rec.map(rupee).join(' → ')}.`,'Talk to members who stopped saving.','loanhealth');
  // internal loans
  const reds=hs.filter(h=>h.light==='red'), ambers=hs.filter(h=>h.light==='amber');
  const arrears=hs.reduce((s,h)=>s+(h.arrears||0),0), out=hs.reduce((s,h)=>s+h.outstanding,0);
  if(reds.length) add('high',reds.length+' loan(s) badly overdue',`Two or more instalments unpaid or over 30 days late: ${reds.slice(0,4).map(h=>h.member.name).join(', ')}.`,'Visit these members and agree a repayment plan.','loanhealth');
  if(ambers.length) add('med',ambers.length+' loan(s) slightly late',ambers.slice(0,4).map(h=>h.member.name).join(', ')+' have one instalment unpaid.','Remind them before the next meeting.','loanhealth');
  if(out>0){ const ratio=arrears/out; if(ratio>0.25) add('high','Weak recovery',`Overdue amount ${rupee(arrears)} is ${Math.round(ratio*100)}% of loans outstanding.`,'Make recovery the first agenda item.','loanhealth'); else if(ratio>0.1) add('med','Recovery is slipping',`Overdue amount ${rupee(arrears)} is ${Math.round(ratio*100)}% of loans outstanding.`,'Follow up on overdue instalments.','loanhealth'); }
  // cash
  const cash=accountBalance('CASH'), bank=accountBalance('BANK');
  if(cash<0) add('high','Cash balance is negative',`Cash in hand shows ${rupee(cash)}.`,'Check missing receipts or wrong dates.','dataquality');
  if(bank<0) add('high','Bank balance is negative',`Bank balance shows ${rupee(bank)}.`,'Check bank entries against the passbook.','reconciliation');
  // bookkeeping gaps
  const mset=new Set(DB.transactions.map(t=>monthKey(t.date))), first=DB.transactions.map(t=>t.date).sort()[0];
  if(first){ const miss=[]; let d=new Date(first.slice(0,7)+'-01'); const end=new Date(); end.setDate(1); end.setMonth(end.getMonth()-1);
    while(d<=end){ const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); if(!mset.has(k)) miss.push(k); d.setMonth(d.getMonth()+1); }
    if(miss.length) add('med','Months with no entries','No entries at all in: '+miss.slice(-6).join(', ')+'.','Enter the missing months (Daily Entries Upload helps).','dailyimport'); }
  const dq=dqCounts(); if(dq.red) add('high',dq.red+' serious record check(s) failing','Data Quality found items that do not agree with the books.','Open Data Quality and use the Fix button.','dataquality');
  // concentration
  if(out>0 && hs.length>=3){ const by={}; hs.forEach(h=>by[h.member.id]=(by[h.member.id]||0)+h.outstanding);
    const top=Object.entries(by).sort((a,b)=>b[1]-a[1])[0]; if(top && top[1]/out>0.35) add('med','Loans are concentrated',`${memberName(top[0])} holds ${Math.round(top[1]/out*100)}% of all loans outstanding.`,'Spread lending more widely; check the group\'s lending policy.','loans'); }
  const h=ssHealth(); if(h.band==='weak') add('high','Overall group health is weak',`App health score is ${h.score}/100.`,'Start with the red items above.','smarthealth');
  const rank={high:0,med:1,low:2}; return W.sort((a,b)=>rank[a.sev]-rank[b.sev]);
}
const SEVC={high:'#dc2626',med:'#f59e0b',low:'#2563eb'};
function sevLabel(s){ return s==='high'?stT('High','उच्च','ਉੱਚ'):s==='med'?stT('Medium','मध्यम','ਦਰਮਿਆਨਾ'):stT('Low','कम','ਘੱਟ'); }
function viewEarlyWarnings(){
  const w=earlyWarnings(), h=ssHealth();
  let html=`<div class="section-title"><h2>⚠ ${esc(stT('Early Warning System','पूर्व चेतावनी प्रणाली','ਪੂਰਵ ਚੇਤਾਵਨੀ ਪ੍ਰਣਾਲੀ'))}</h2></div>
   <div class="card" style="border-left:6px solid ${healthColor(h.band)};overflow-x:auto"><div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div style="font-size:42px;font-weight:800;color:${healthColor(h.band)}">${h.score}<span style="font-size:18px">/100</span></div><div><b>${esc(stT('Group health (app indicator)','समूह की सेहत (ऐप संकेतक)','ਸਮੂਹ ਦੀ ਸਿਹਤ (ਐਪ ਸੰਕੇਤਕ)'))}: ${esc(healthBandLabel(h.band))}</b><div class="hint">${esc(stT('Calculated by fixed formula from your own records. It is not an official grade.','आपके अपने रिकॉर्ड से तय सूत्र से निकाला गया। यह सरकारी ग्रेड नहीं है।','ਤੁਹਾਡੇ ਆਪਣੇ ਰਿਕਾਰਡ ਤੋਂ ਤੈਅ ਸੂਤਰ ਨਾਲ ਕੱਢਿਆ ਗਿਆ। ਇਹ ਸਰਕਾਰੀ ਗ੍ਰੇਡ ਨਹੀਂ ਹੈ।'))}</div></div></div>
   <table class="tbl" style="margin-top:8px"><tr><th>${esc(stT('Part','भाग','ਭਾਗ'))}</th><th>${esc(stT('Marks','अंक','ਅੰਕ'))}</th><th>${esc(stT('Based on','आधार','ਆਧਾਰ'))}</th></tr>${h.parts.map(p=>`<tr><td>${esc(pick3(p.label))}</td><td>${p.pts} / ${p.w}</td><td class="hint">${esc(p.note)}</td></tr>`).join('')}</table></div>`;
  if(!w.length) html+=`<div class="card">✅ ${esc(stT('No warnings. Records look healthy.','कोई चेतावनी नहीं। रिकॉर्ड ठीक दिखते हैं।','ਕੋਈ ਚੇਤਾਵਨੀ ਨਹੀਂ। ਰਿਕਾਰਡ ਠੀਕ ਲੱਗਦੇ ਹਨ।'))}</div>`;
  html+=w.map(x=>`<div class="card" style="border-left:6px solid ${SEVC[x.sev]}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(x.title)}</b><span class="hint">${esc(sevLabel(x.sev))} · ${fmtDate(x.date)}</span></div><div>${esc(x.reason)}</div><div>👉 ${esc(x.action)}</div><button class="btn small secondary" onclick="go('${x.go}')">${esc(stT('Open','खोलें','ਖੋਲ੍ਹੋ'))}</button></div>`).join('');
  return html;
}
function healthCard(){
  const h=ssHealth(), w=earlyWarnings().slice(0,3);
  return `<div class="card" style="margin-bottom:14px;border-left:6px solid ${healthColor(h.band)}"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><div class="hint">${esc(stT('Group health','समूह की सेहत','ਸਮੂਹ ਦੀ ਸਿਹਤ'))}</div><b style="font-size:30px;color:${healthColor(h.band)}">${h.score}/100</b> <span>${esc(healthBandLabel(h.band))}</span></div><button class="btn small secondary" onclick="go('smarthealth')">${esc(stT('Details','विवरण','ਵੇਰਵਾ'))}</button></div>`+
    w.map(x=>`<div style="border-left:4px solid ${SEVC[x.sev]};padding-left:8px;margin-top:6px"><a style="cursor:pointer" onclick="go('${x.go}')"><b>${esc(x.title)}</b> — ${esc(x.action)}</a></div>`).join('')+`</div>`;
}

/* ---------- Bank Loan Readiness (configurable, explainable) ---------- */
const RD_DEF = [
  {id:'meet', w:15, th:5, unit:'meetings in last 6 months', label:['Regular meetings','नियमित बैठकें','ਨਿਯਮਿਤ ਮੀਟਿੰਗਾਂ'], fix:'Hold and record meetings every month.',
    ev:th=>{ const n=DB.meetings.filter(m=>m.date>=stAddDays(todayStr(),-183)).length; return {r:Math.min(1,n/th), t:`${n} meetings recorded in the last 6 months (target ${th})`}; }},
  {id:'sav', w:15, th:90, unit:'% of member-months with savings (last 3 months)', label:['Savings discipline','बचत अनुशासन','ਬੱਚਤ ਅਨੁਸ਼ਾਸਨ'], fix:'Collect savings from every member every month.',
    ev:th=>{ const mem=activeMembers(), now=new Date(), tx=liveTx(); let ok=0,tot=0;
      for(let i=1;i<=3;i++){ const d=new Date(now.getFullYear(),now.getMonth()-i,1), k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
        mem.forEach(m=>{ tot++; if(tx.some(t=>t.memberId===m.id&&t.credit==='MEMBER_SAVINGS'&&monthKey(t.date)===k)) ok++; }); }
      const p=tot?Math.round(ok/tot*100):0; return {r:Math.min(1,p/th), t:`${p}% of member-months had savings (target ${th}%)`}; }},
  {id:'rep', w:20, th:80, unit:'% of internal loans on track', label:['Internal loan repayment','आंतरिक ऋण वापसी','ਅੰਦਰੂਨੀ ਕਰਜ਼ਾ ਵਾਪਸੀ'], fix:'Recover overdue instalments before applying.',
    ev:th=>{ const hs=loanHealthData(); if(!hs.length) return {r:0.5, t:'No internal loan history yet, so repayment cannot be shown'}; const g=hs.filter(h=>h.light==='green').length, p=Math.round(g/hs.length*100); return {r:Math.min(1,p/th), t:`${g} of ${hs.length} running loans are on track (${p}%, target ${th}%)`}; }},
  {id:'age', w:5, th:6, unit:'months since formation', label:['Age of group','समूह की आयु','ਸਮੂਹ ਦੀ ਉਮਰ'], fix:'Enter the formation date in Profile.',
    ev:th=>{ const f=DB.profile.formationDate; if(!f) return {r:0, t:'Formation date is not entered', miss:'Formation date'}; const mo=Math.floor(stDiff(f,todayStr())/30.4); return {r:Math.min(1,mo/th), t:`Group is about ${mo} months old (target ${th})`}; }},
  {id:'grade', w:15, th:0, unit:'(grade A=100%, B=75%, C=50%, D=25%)', label:['Grading','ग्रेडिंग','ਗ੍ਰੇਡਿੰਗ'], fix:'Improve the weakest grading indicator.',
    ev:th=>{ try{ const g=computeGrading(monthKey(todayStr())); if(g.gradePending) return {r:0.5, t:'Grade is still pending (not enough months)'}; const m={A:1,B:0.75,C:0.5,D:0.25}[g.grade]; return {r:m||0, t:`Grade worked out by this app: ${g.grade||'—'}`}; }catch(e){ return {r:0, t:'Grading could not be worked out'}; } }},
  {id:'liab', w:10, th:4, unit:'x of savings allowed as bank loan outstanding', label:['Existing bank liabilities','मौजूदा बैंक देनदारी','ਮੌਜੂਦਾ ਬੈਂਕ ਦੇਣਦਾਰੀ'], fix:'Repay existing bank loan instalments on time.',
    ev:th=>{ const bo=(DB.bankLoans||[]).reduce((s,b)=>{ const v=bankLoanOutstanding(b.id); return s+(typeof v==='number'?v:(v&&v.principal)||0); },0), sav=activeMembers().reduce((s,m)=>s+memberSavingsBalance(m.id),0);
      if(bo<=0) return {r:1, t:'No bank loan outstanding'}; const lim=th*sav; return {r:bo<=lim?1:(lim/bo), t:`Bank loan outstanding ${rupee(bo)} against savings ${rupee(sav)} (allowed up to ${th}x)`}; }},
  {id:'dq', w:10, th:3, unit:'minor data issues allowed', label:['Record quality','रिकॉर्ड की गुणवत्ता','ਰਿਕਾਰਡ ਦੀ ਗੁਣਵੱਤਾ'], fix:'Open Data Quality and fix each item.',
    ev:th=>{ const d=dqCounts(); return {r:d.red>0?0:(d.amber<=th?1:th/d.amber), t:`${d.red} serious and ${d.amber} minor issues (minor allowed ${th})`}; }},
  {id:'docs', w:10, th:3, unit:'kinds of documents attached', label:['Evidence documents','प्रमाण दस्तावेज़','ਪ੍ਰਮਾਣ ਦਸਤਾਵੇਜ਼'], fix:'Attach the missing documents in the Evidence Register.',
    ev:th=>{ const need=['Passbook page','Meeting register','Bank statement'], have=need.filter(k=>photoList().some(a=>a.kind===k)), miss=need.filter(k=>!have.includes(k)); return {r:Math.min(1,have.length/th), t:`${have.length} of ${need.length} key document kinds attached`, miss:miss.length?'Evidence: '+miss.join(', '):''}; }}
];
function readinessConfig(){
  const saved=(DB.settings.readiness)||{}; const cfg={};
  RD_DEF.forEach(d=>{ const s=saved[d.id]||{}; cfg[d.id]={enabled:s.enabled!==false, w:s.w!==undefined?Number(s.w):d.w, th:s.th!==undefined?Number(s.th):d.th}; });
  return cfg;
}
function readinessAssess(){
  const cfg=readinessConfig(); const rows=[]; let tw=0, ts=0; const missing=[];
  RD_DEF.forEach(d=>{ const c=cfg[d.id]; if(!c.enabled) return; const e=d.ev(c.th); const pts=c.w*e.r; tw+=c.w; ts+=pts; if(e.miss) missing.push(e.miss);
    rows.push({id:d.id, label:d.label, w:c.w, r:e.r, pts:Math.round(pts*10)/10, evidence:e.t, action:e.r>=0.999?'':d.fix}); });
  const prof=[['name','Group name'],['village','Village'],['district','District'],['formationDate','Formation date']].filter(p=>!DB.profile[p[0]]).map(p=>'Profile: '+p[1]);
  const score=tw?Math.round(ts/tw*100):0; return {score, rows, missing:missing.concat(prof), band:score>=75?'good':score>=50?'watch':'weak'};
}
function readinessSave(){
  const cfg={}; RD_DEF.forEach(d=>{ const g=id=>document.getElementById('rd_'+id+'_'+d.id);
    const rv=x=>{ const v=(g(x)||{}).value; return (v===''||v===undefined)?NaN:Number(v); }; const w=rv('w'), th=rv('th');
    cfg[d.id]={enabled:!!(g('on')||{checked:true}).checked, w:isFinite(w)&&w>=0?w:d.w, th:isFinite(th)&&th>=0?th:d.th}; });
  DB.settings.readiness=cfg; logAudit('READINESS_CONFIG','Bank loan readiness criteria changed'); saveDB(); flash('ok','Criteria saved.'); render();
}
function readinessReset(){ DB.settings.readiness=null; logAudit('READINESS_CONFIG','Readiness criteria reset to defaults'); saveDB(); render(); }
function viewReadiness(){
  const a=readinessAssess(), cfg=readinessConfig();
  let html=`<div class="section-title"><h2>🏦 ${esc(stT('Bank Loan Readiness','बैंक ऋण तैयारी','ਬੈਂਕ ਕਰਜ਼ਾ ਤਿਆਰੀ'))}</h2></div>
   <div class="msg amber">${esc(stT('This is a locally configured checklist score from your own records. It is not an official bank score and does not promise a loan. The bank decides on its own appraisal.','यह आपके अपने रिकॉर्ड से बना स्थानीय चेकलिस्ट स्कोर है। यह बैंक का आधिकारिक स्कोर नहीं है और ऋण का वादा नहीं करता। निर्णय बैंक अपने मूल्यांकन से करता है।','ਇਹ ਤੁਹਾਡੇ ਆਪਣੇ ਰਿਕਾਰਡ ਤੋਂ ਬਣਿਆ ਸਥਾਨਕ ਚੈੱਕਲਿਸਟ ਸਕੋਰ ਹੈ। ਇਹ ਬੈਂਕ ਦਾ ਅਧਿਕਾਰਤ ਸਕੋਰ ਨਹੀਂ ਅਤੇ ਕਰਜ਼ੇ ਦਾ ਵਾਅਦਾ ਨਹੀਂ ਕਰਦਾ। ਫ਼ੈਸਲਾ ਬੈਂਕ ਆਪਣੇ ਮੁਲਾਂਕਣ ਨਾਲ ਕਰਦਾ ਹੈ।'))}</div>
   <div class="card" style="border-left:6px solid ${healthColor(a.band)}"><b style="font-size:40px;color:${healthColor(a.band)}">${a.score}%</b> <b>${esc(a.band==='good'?stT('Records look ready for a bank discussion','रिकॉर्ड बैंक से बात के लिए तैयार दिखते हैं','ਰਿਕਾਰਡ ਬੈਂਕ ਨਾਲ ਗੱਲ ਲਈ ਤਿਆਰ ਲੱਗਦੇ ਹਨ'):a.band==='watch'?stT('Some gaps to close first','पहले कुछ कमियाँ दूर करें','ਪਹਿਲਾਂ ਕੁਝ ਕਮੀਆਂ ਦੂਰ ਕਰੋ'):stT('Not ready yet','अभी तैयार नहीं','ਹਾਲੇ ਤਿਆਰ ਨਹੀਂ'))}</b></div>
   <div class="card" style="overflow-x:auto"><table class="tbl"><tr><th>${esc(stT('Indicator','संकेतक','ਸੰਕੇਤਕ'))}</th><th>${esc(stT('Marks','अंक','ਅੰਕ'))}</th><th>${esc(stT('Evidence from your books','आपकी बहियों से प्रमाण','ਤੁਹਾਡੀਆਂ ਬਹੀਆਂ ਤੋਂ ਪ੍ਰਮਾਣ'))}</th><th>${esc(stT('What to do','क्या करें','ਕੀ ਕਰੋ'))}</th></tr>`+
   a.rows.map(r=>`<tr><td><b>${esc(pick3(r.label))}</b></td><td>${r.pts} / ${r.w}<div style="background:#e5e7eb;height:6px;border-radius:3px"><div style="width:${Math.round(r.r*100)}%;height:6px;border-radius:3px;background:${r.r>=0.75?'#16a34a':r.r>=0.5?'#f59e0b':'#dc2626'}"></div></div></td><td class="hint">${esc(r.evidence)}</td><td>${esc(r.action||'✔')}</td></tr>`).join('')+`</table></div>`;
  html+=`<div class="card"><h3 style="margin-top:0">${esc(stT('Missing documents / information','कमी वाले दस्तावेज़ / जानकारी','ਘਟ ਦਸਤਾਵੇਜ਼ / ਜਾਣਕਾਰੀ'))}</h3>${a.missing.length?'<ul>'+a.missing.map(m=>'<li>'+esc(m)+'</li>').join('')+'</ul>':'✅ '+esc(stT('Nothing missing','कुछ कम नहीं','ਕੁਝ ਘੱਟ ਨਹੀਂ'))}<div class="row"><button class="btn small" onclick="go('photos')">${esc(stT('Evidence Register','प्रमाण रजिस्टर','ਪ੍ਰਮਾਣ ਰਜਿਸਟਰ'))}</button><button class="btn small secondary" onclick="go('bankpack')">${esc(stT('Bank-Ready Package','बैंक के लिए फ़ाइल','ਬੈਂਕ ਲਈ ਫ਼ਾਈਲ'))}</button><button class="btn small secondary" onclick="go('bankapp')">${esc(stT('Loan application','ऋण आवेदन','ਕਰਜ਼ਾ ਅਰਜ਼ੀ'))}</button></div></div>`;
  html+=`<details class="card"><summary><b>⚙ ${esc(stT('Change criteria (weights and targets)','मानदंड बदलें (भार और लक्ष्य)','ਮਾਪਦੰਡ ਬਦਲੋ (ਭਾਰ ਅਤੇ ਟੀਚੇ)'))}</b></summary><table class="tbl"><tr><th></th><th>${esc(stT('Indicator','संकेतक','ਸੰਕੇਤਕ'))}</th><th>${esc(stT('Weight','भार','ਭਾਰ'))}</th><th>${esc(stT('Target','लक्ष्य','ਟੀਚਾ'))}</th></tr>`+
   RD_DEF.map(d=>`<tr><td><input type="checkbox" id="rd_on_${d.id}" ${cfg[d.id].enabled?'checked':''}></td><td>${esc(pick3(d.label))}<div class="hint">${esc(d.unit)}</div></td><td><input type="number" min="0" style="width:70px" id="rd_w_${d.id}" value="${cfg[d.id].w}"></td><td>${d.id==='grade'?'—':`<input type="number" min="0" style="width:70px" id="rd_th_${d.id}" value="${cfg[d.id].th}">`}</td></tr>`).join('')+
   `</table><div class="row"><button class="btn" onclick="readinessSave()">💾 ${esc(stT('Save','सेव करें','ਸੇਵ ਕਰੋ'))}</button><button class="btn secondary" onclick="readinessReset()">${esc(stT('Reset to defaults','मूल पर लौटें','ਮੂਲ ਤੇ ਮੁੜੋ'))}</button></div></details>`;
  return html;
}

/* ---------- Digital Evidence Register ---------- */
const EV_KINDS=['Passbook page','Meeting register','Bank statement','Bank slip','Receipt','Meeting resolution','Loan document','Other'];
const EV_MAX_PDF=1200000;
function evLinkOptions(type){
  if(type==='txn') return liveTx().slice(-60).reverse().map(t=>({v:t.id, l:fmtDate(t.date)+' · '+(t.narration||t.type||t.id).toString().slice(0,40)+' · '+rupee(t.amount)}));
  if(type==='loan') return DB.loans.map(l=>({v:l.id, l:l.id+' · '+memberName(l.memberId)}));
  if(type==='member') return activeMembers().map(m=>({v:m.id, l:m.name}));
  if(type==='meeting') return DB.meetings.slice().sort((a,b)=>a.date<b.date?1:-1).slice(0,40).map(m=>({v:m.id||m.date, l:fmtDate(m.date)}));
  return [];
}
function evLinkLabel(a){ if(!a.linkType||a.linkType==='none') return ''; const o=evLinkOptions(a.linkType).find(x=>x.v===a.linkId); return a.linkType+': '+(o?o.l:a.linkId||''); }
function evValidate(f){
  const ok=['image/jpeg','image/png','image/webp','application/pdf'];
  if(!f) return 'No file chosen.'; if(!ok.includes(f.type)) return 'Only photos (JPG, PNG, WebP) and PDF files are allowed.';
  if(f.size>8000000) return 'File is larger than 8 MB.'; if(f.type==='application/pdf' && f.size>EV_MAX_PDF) return 'PDF is larger than 1.2 MB. Make it smaller or photograph the pages.'; return '';
}
function evRead(id){ return (document.getElementById(id)||{}).value||''; }
function photoPick(inp){
  const f=inp.files&&inp.files[0]; const err=evValidate(f); if(err){ alert(err); inp.value=''; return; }
  const meta={kind:evRead('photoKind')||'Other', memberId:evRead('photoMember'), note:evRead('photoNote'), ref:evRead('evRef').trim(), linkType:evRead('evLinkType')||'none', linkId:evRead('evLinkId'), mime:f.type, size:f.size};
  if(meta.linkType!=='none' && !meta.linkId){ alert('Choose what this document belongs to, or choose "Nothing".'); inp.value=''; return; }
  const done=data=>{ photoAdd(Object.assign(meta,{data})); flash('ok',stT('Document saved in the register.','दस्तावेज़ रजिस्टर में रखा गया।','ਦਸਤਾਵੇਜ਼ ਰਜਿਸਟਰ ਵਿੱਚ ਰੱਖਿਆ ਗਿਆ।')); render(); };
  if(f.type==='application/pdf'){ const fr=new FileReader(); fr.onload=()=>done(fr.result); fr.readAsDataURL(f); } else shrinkImage(f,1100,0.6,done);
}
function evType(){ const t=evRead('evLinkType'); const s=document.getElementById('evLinkId'); if(s) s.innerHTML=evLinkOptions(t).map(o=>`<option value="${esc(o.v)}">${esc(o.l)}</option>`).join(''); }
let EV_FILTER='';
function viewPhotos(){
  const mb=(photoBytes()/1048576).toFixed(1);
  const list=photoList().filter(a=>!EV_FILTER || (a.kind+' '+(a.ref||'')+' '+(a.note||'')).toLowerCase().includes(EV_FILTER.toLowerCase()));
  let html=`<div class="section-title"><h2>🗂 ${esc(stT('Digital Evidence Register','डिजिटल प्रमाण रजिस्टर','ਡਿਜੀਟਲ ਪ੍ਰਮਾਣ ਰਜਿਸਟਰ'))}</h2></div>
   <div class="card"><h3 style="margin-top:0">${esc(stT('Add a document','दस्तावेज़ जोड़ें','ਦਸਤਾਵੇਜ਼ ਜੋੜੋ'))}</h3>
   <div class="grid cols3"><div class="field"><label>${esc(stT('What is it','यह क्या है','ਇਹ ਕੀ ਹੈ'))}</label><select id="photoKind">${EV_KINDS.map(k=>`<option>${k}</option>`).join('')}</select></div>
   <div class="field"><label>${esc(stT('Belongs to','किससे जुड़ा है','ਕਿਸ ਨਾਲ ਜੁੜਿਆ'))}</label><select id="evLinkType" onchange="evType()"><option value="none">—</option><option value="txn">Transaction</option><option value="loan">Loan</option><option value="member">Member</option><option value="meeting">Meeting</option></select></div>
   <div class="field"><label>${esc(stT('Record','रिकॉर्ड','ਰਿਕਾਰਡ'))}</label><select id="evLinkId"></select></div>
   <div class="field"><label>${esc(stT('Reference no. (slip / cheque / UTR)','संदर्भ संख्या','ਹਵਾਲਾ ਨੰਬਰ'))}</label><input id="evRef"></div>
   <div class="field"><label>${esc(stT('Member (optional)','सदस्य (वैकल्पिक)','ਮੈਂਬਰ (ਵਿਕਲਪਿਕ)'))}</label><select id="photoMember"><option value="">—</option>${activeMembers().map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div>
   <div class="field"><label>${esc(stT('Note','टिप्पणी','ਟਿੱਪਣੀ'))}</label><input id="photoNote"></div></div>
   <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onchange="photoPick(this)">
   <p class="hint">${esc(stT('Allowed: photos and PDF up to 1.2 MB. Each entry records the date, the user and the reference. Storage used:','अनुमति: फ़ोटो और 1.2 MB तक PDF। हर प्रविष्टि में तारीख, उपयोगकर्ता और संदर्भ दर्ज होता है। उपयोग हुई जगह:','ਆਗਿਆ: ਫ਼ੋਟੋ ਅਤੇ 1.2 MB ਤੱਕ PDF। ਹਰ ਐਂਟਰੀ ਵਿੱਚ ਮਿਤੀ, ਵਰਤੋਂਕਾਰ ਅਤੇ ਹਵਾਲਾ ਦਰਜ ਹੁੰਦਾ ਹੈ। ਵਰਤੀ ਥਾਂ:'))} ${mb} MB.${photoBytes()>2500000?' <b style="color:#b91c1c">'+esc(stT('Storage is getting full. Take a backup and delete old items.','जगह भर रही है। बैकअप लें और पुराने हटाएँ।','ਥਾਂ ਭਰ ਰਹੀ ਹੈ। ਬੈਂਕਅੱਪ ਲਓ ਅਤੇ ਪੁਰਾਣੇ ਹਟਾਓ।'))+'</b>':''}</p></div>
   <div class="card"><input placeholder="🔍 ${esc(stT('Search kind, reference or note','प्रकार, संदर्भ या टिप्पणी खोजें','ਕਿਸਮ, ਹਵਾਲਾ ਜਾਂ ਟਿੱਪਣੀ ਖੋਜੋ'))}" value="${esc(EV_FILTER)}" oninput="EV_FILTER=this.value" onchange="render()" style="width:100%"></div>
   <div class="grid cols3">`+list.map(a=>{ const pdf=(a.mime==='application/pdf')||String(a.data).startsWith('data:application/pdf');
     return `<div class="card">${pdf?`<div style="height:110px;display:flex;align-items:center;justify-content:center;background:#f3f4f6;font-size:40px;cursor:pointer" onclick="photoView('${a.id}')">📄 PDF</div>`:`<img src="${a.data}" style="width:100%;max-height:140px;object-fit:cover;cursor:pointer" onclick="photoView('${a.id}')">`}<div><b>${esc(a.kind)}</b> · ${fmtDate(a.date)}</div><div class="hint">${esc(a.ref?'Ref: '+a.ref+' · ':'')}${esc(evLinkLabel(a))} ${esc(a.memberId?memberName(a.memberId):'')} ${esc(a.note||'')}</div><div class="hint">${esc(stT('Added by','जोड़ने वाला','ਜੋੜਨ ਵਾਲਾ'))}: ${esc(a.by||'—')} · ${esc(a.at||'')}</div><button class="btn small secondary" onclick="photoDelete('${a.id}')">🗑</button></div>`; }).join('')+`</div>`;
  if(!list.length) html+=`<div class="card hint">${esc(stT('No documents yet.','अभी कोई दस्तावेज़ नहीं।','ਹਾਲੇ ਕੋਈ ਦਸਤਾਵੇਜ਼ ਨਹੀਂ।'))}</div>`;
  html+=`<div class="card"><h3 style="margin-top:0">🖼 ${esc(stT('Group logo for printed statements','छपे विवरणों के लिए समूह का लोगो','ਛਪੇ ਵਿਵਰਣਾਂ ਲਈ ਸਮੂਹ ਦਾ ਲੋਗੋ'))}</h3>${DB.settings.logo?`<img src="${DB.settings.logo}" style="height:70px"><br><button class="btn small secondary" onclick="logoRemove()">${esc(stT('Remove','हटाएँ','ਹਟਾਓ'))}</button>`:''}<input type="file" accept="image/*" onchange="logoPick(this)"></div>`;
  return html;
}
function photoView(id){ const a=photoList().find(x=>x.id===id); if(!a) return; const pdf=(a.mime==='application/pdf')||String(a.data).startsWith('data:application/pdf');
  openModal(`<button class="close" onclick="closeModal()">×</button>${pdf?`<p><a href="${a.data}" download="${esc((a.ref||a.id)+'.pdf')}" class="btn">⬇ PDF</a></p><embed src="${a.data}" type="application/pdf" style="width:100%;height:60vh">`:`<img src="${a.data}" style="width:100%">`}<div class="hint">${esc(a.kind)} · ${fmtDate(a.date)} · ${esc(a.ref||'')} ${esc(a.note||'')}</div>`); }

/* ---------- Member Financial Passport (member-authorised) ---------- */
let PASS={mid:'', savings:true, loans:true, history:true, contact:false, consent:false};
function passportHTML(mid, o){
  const m=DB.members.find(x=>x.id===mid); if(!m) return '';
  const p=passbookData(mid), loans=DB.loans.filter(l=>l.memberId===mid);
  const hs=loanHealthData().filter(h=>h.member.id===mid);
  const onTime=hs.filter(h=>h.light==='green').length;
  let h=`<div class="bankpack"><h2 style="margin:0">Member Financial Passport</h2><div>${esc(DB.profile.name||'SHG')} · ${fmtDate(todayStr())}</div>
   <h3>Member</h3><table class="tbl"><tr><td style="width:35%"><b>Name</b></td><td>${esc(m.name)}</td></tr><tr><td><b>Member ID</b></td><td>${esc(m.id)}</td></tr>${m.joinDate?`<tr><td><b>Joined group</b></td><td>${fmtDate(m.joinDate)}</td></tr>`:''}${o.contact&&(m.mobile||m.phone)?`<tr><td><b>Mobile</b></td><td>${esc(m.mobile||m.phone)}</td></tr>`:''}</table>`;
  if(o.savings) h+=`<h3>Savings</h3><table class="tbl"><tr><td style="width:35%"><b>Savings balance today</b></td><td>${rupee(p.savings)}</td></tr></table>`;
  if(o.loans) h+=`<h3>Loans from the group</h3>`+(loans.length?`<table class="tbl"><tr><th>Loan</th><th>Given</th><th>Principal</th><th>Outstanding</th><th>Status</th></tr>${loans.map(l=>{ const out=l.status==='Closed'?0:loanOutstanding(l.id).principal; return `<tr><td>${esc(l.id)}</td><td>${l.disbursedDate||l.date?fmtDate(l.disbursedDate||l.date):''}</td><td>${rupee(l.principal||l.amount||0)}</td><td>${rupee(out)}</td><td>${esc(l.status||'')}</td></tr>`; }).join('')}</table>`:'<p>No loans taken from the group.</p>');
  if(o.history) h+=`<h3>Recent account history</h3>`+(p.rows.length?`<table class="tbl"><tr><th>Date</th><th>Entry</th><th>Amount</th></tr>${p.rows.map(r=>`<tr><td>${fmtDate(r.date)}</td><td>${esc(r.k[0])}</td><td>${r.sign}${rupee(r.amt)}</td></tr>`).join('')}</table>`:'<p>No entries.</p>')+(hs.length?`<p>Running loans on track: ${onTime} of ${hs.length} (app indicator, not an official rating).</p>`:'');
  h+=`<p style="margin-top:28px">Member signature (authorising sharing): ____________________ &nbsp; Secretary: ____________________ &nbsp; Date: ________</p><p class="hint">Prepared from the group's own books with the member's authorisation. Shared only for the purpose the member has agreed. Not a credit report or a bank rating.</p></div>`;
  return h;
}
function passportIssue(){ if(!PASS.consent){ alert('Tick the consent box first.'); return false; } logAudit('PASSPORT_ISSUED','Financial passport issued for '+memberName(PASS.mid)+' (savings:'+PASS.savings+' loans:'+PASS.loans+' history:'+PASS.history+' contact:'+PASS.contact+')'); saveDB(); return true; }
function passportPrint(){ if(passportIssue()) window.print(); }
function passportDownload(){ if(passportIssue()) downloadFile('Financial-Passport-'+memberName(PASS.mid).replace(/\W+/g,'_')+'-'+todayStr()+'.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Financial Passport</title><style>body{font-family:Arial,sans-serif;max-width:800px;margin:20px auto;padding:0 12px}table{border-collapse:collapse;width:100%;margin:6px 0}td,th{border:1px solid #bbb;padding:5px 8px;text-align:left;font-size:14px}th{background:#eee}.hint{color:#666;font-size:12px}</style>'+passportHTML(PASS.mid,PASS),'text/html'); }
function viewPassport(){
  const mem=activeMembers(); if(!PASS.mid && mem.length) PASS.mid=mem[0].id;
  const cb=(k,l)=>`<label style="display:block;margin:4px 0"><input type="checkbox" ${PASS[k]?'checked':''} onchange="PASS.${k}=this.checked;render()"> ${esc(l)}</label>`;
  return `<div class="section-title no-print"><h2>🪪 ${esc(stT('Member Financial Passport','सदस्य वित्तीय पासपोर्ट','ਮੈਂਬਰ ਵਿੱਤੀ ਪਾਸਪੋਰਟ'))}</h2></div>
   <div class="card no-print"><div class="field"><label>${esc(stT('Member','सदस्य','ਮੈਂਬਰ'))}</label><select onchange="PASS.mid=this.value;render()">${mem.map(m=>`<option value="${m.id}" ${PASS.mid===m.id?'selected':''}>${esc(m.name)}</option>`).join('')}</select></div>
   <b>${esc(stT('What may be shared (member decides)','क्या साझा हो (सदस्य तय करे)','ਕੀ ਸਾਂਝਾ ਹੋਵੇ (ਮੈਂਬਰ ਤੈਅ ਕਰੇ)'))}</b>${cb('savings',stT('Savings balance','बचत शेष','ਬੱਚਤ ਬਕਾਇਆ'))}${cb('loans',stT('Loans','ऋण','ਕਰਜ਼ੇ'))}${cb('history',stT('Recent account history','हाल का हिसाब','ਹਾਲ ਦਾ ਹਿਸਾਬ'))}${cb('contact',stT('Mobile number','मोबाइल नंबर','ਮੋਬਾਈਲ ਨੰਬਰ'))}
   <label style="display:block;margin:8px 0;font-weight:700"><input type="checkbox" ${PASS.consent?'checked':''} onchange="PASS.consent=this.checked;render()"> ${esc(stT('The member has agreed to share this information.','सदस्य ने यह जानकारी साझा करने की सहमति दी है।','ਮੈਂਬਰ ਨੇ ਇਹ ਜਾਣਕਾਰੀ ਸਾਂਝੀ ਕਰਨ ਦੀ ਸਹਿਮਤੀ ਦਿੱਤੀ ਹੈ।'))}</label>
   <div class="row"><button class="btn" ${PASS.consent?'':'disabled'} onclick="passportPrint()">🖨 ${esc(stT('Print','छापें','ਛਾਪੋ'))}</button><button class="btn secondary" ${PASS.consent?'':'disabled'} onclick="passportDownload()">⬇ ${esc(stT('Save as file','फ़ाइल रखें','ਫ਼ਾਈਲ ਰੱਖੋ'))}</button></div></div>
   <div class="card" style="overflow-x:auto">${passportHTML(PASS.mid,PASS)}</div>`;
}

/* ---------- Notifications ---------- */
function notifyItems(){
  const items=remindersList().map(r=>pick3(r.t));
  earlyWarnings().filter(w=>w.sev==='high').slice(0,3).forEach(w=>items.push(w.title+' — '+w.action));
  const fyEnd=(()=>{ const s=new Date(fyStart()+'T00:00:00'); s.setFullYear(s.getFullYear()+1); s.setDate(s.getDate()-1); return s.toISOString().slice(0,10); })();
  const d=stDiff(todayStr(),fyEnd); if(d>=0&&d<=30) items.push('Financial year ends in '+d+' day(s). Plan the closing.');
  return Array.from(new Set(items));
}
function notifySupported(){ return typeof Notification!=='undefined'; }
function notifyEnable(){
  if(!notifySupported()){ alert(stT('This browser does not support notifications. Reminders still appear on the Dashboard.','यह ब्राउज़र सूचनाएँ नहीं दिखाता। याद दिलाने वाली बातें डैशबोर्ड पर दिखेंगी।','ਇਹ ਬ੍ਰਾਊਜ਼ਰ ਸੂਚਨਾਵਾਂ ਨਹੀਂ ਦਿਖਾਉਂਦਾ। ਯਾਦ ਦਿਵਾਉਣ ਵਾਲੀਆਂ ਗੱਲਾਂ ਡੈਸ਼ਬੋਰਡ ਤੇ ਦਿਖਣਗੀਆਂ।')); return; }
  Notification.requestPermission().then(p=>{ DB.settings.notify=(p==='granted'); logAudit('NOTIFY_SETTING','Notifications '+(p==='granted'?'enabled':'not allowed')); saveDB(); render(); });
}
function notifyDisable(){ DB.settings.notify=false; saveDB(); render(); }
function notifyShow(title,body){
  try{ if(navigator.serviceWorker && navigator.serviceWorker.getRegistration){ navigator.serviceWorker.getRegistration().then(r=>{ if(r&&r.showNotification) r.showNotification(title,{body,icon:'icon-192.png',tag:'shg-'+todayStr()}); else new Notification(title,{body}); }).catch(()=>new Notification(title,{body})); } else new Notification(title,{body}); }catch(e){}
}
function notifyDueOnOpen(){
  try{ if(!DB.settings.notify || !notifySupported() || Notification.permission!=='granted' || PRACTICE.on) return;
    if(DB.settings.lastNotifyDay===todayStr()) return; const it=notifyItems(); if(!it.length) return;
    DB.settings.lastNotifyDay=todayStr(); saveDB(); notifyShow((DB.profile.name||'SHG SmartSakhi')+' — '+it.length+' reminder(s)', it.slice(0,4).join('\n')); }catch(e){}
}
function notifyTest(){ if(notifySupported() && Notification.permission==='granted') notifyShow('SHG SmartSakhi','Test: notifications are working on this device.'); else alert('Notifications are not allowed yet.'); }
function viewNotifications(){
  const it=notifyItems(), perm=notifySupported()?Notification.permission:'unsupported';
  return `<div class="section-title"><h2>🔔 ${esc(stT('Notifications & Reminders','सूचनाएँ और याद दिलाना','ਸੂਚਨਾਵਾਂ ਅਤੇ ਯਾਦ ਦਿਵਾਉਣਾ'))}</h2></div>
   <div class="card"><p>${esc(stT('Status','स्थिति','ਸਥਿਤੀ'))}: <b>${esc(DB.settings.notify&&perm==='granted'?'ON':perm==='denied'?'Blocked in browser settings':perm==='unsupported'?'Not supported here':'OFF')}</b></p>
   <div class="row"><button class="btn" onclick="notifyEnable()">🔔 ${esc(stT('Allow notifications','सूचनाएँ चालू करें','ਸੂਚਨਾਵਾਂ ਚਾਲੂ ਕਰੋ'))}</button><button class="btn secondary" onclick="notifyTest()">${esc(stT('Send a test','जाँच भेजें','ਜਾਂਚ ਭੇਜੋ'))}</button><button class="btn secondary" onclick="notifyDisable()">${esc(stT('Turn off','बंद करें','ਬੰਦ ਕਰੋ'))}</button></div>
   <p class="hint">${esc(stT('Honest limit: with no server, reminders are shown when the app is opened (once a day) and, on phones where the installed app is allowed, in the notification shelf. They cannot ring while the app is fully closed. Timed background alerts need an optional server.','सीमा: बिना सर्वर के याद दिलाने वाली बातें ऐप खोलने पर (दिन में एक बार) दिखती हैं। ऐप पूरी तरह बंद हो तो घंटी नहीं बज सकती। समय पर पीछे से अलर्ट के लिए वैकल्पिक सर्वर चाहिए।','ਸੀਮਾ: ਸਰਵਰ ਤੋਂ ਬਿਨਾਂ ਯਾਦ ਦਿਵਾਉਣ ਵਾਲੀਆਂ ਗੱਲਾਂ ਐਪ ਖੋਲ੍ਹਣ ਤੇ (ਦਿਨ ਵਿੱਚ ਇੱਕ ਵਾਰ) ਦਿਖਦੀਆਂ ਹਨ। ਐਪ ਪੂਰੀ ਬੰਦ ਹੋਵੇ ਤਾਂ ਘੰਟੀ ਨਹੀਂ ਵੱਜ ਸਕਦੀ। ਸਮੇਂ ਸਿਰ ਅਲਰਟ ਲਈ ਵਿਕਲਪਿਕ ਸਰਵਰ ਚਾਹੀਦਾ ਹੈ।'))}</p></div>
   <div class="card"><h3 style="margin-top:0">${esc(stT('Right now','अभी','ਹੁਣ'))}</h3>${it.length?'<ul>'+it.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'✅ '+esc(stT('Nothing pending','कुछ बाकी नहीं','ਕੁਝ ਬਾਕੀ ਨਹੀਂ'))}</div>`;
}

/* ---------- Financial Literacy Academy ---------- */
const LIT_LESSONS=[
 {id:'l1', ic:'💰', t:['Saving regularly','नियमित बचत','ਨਿਯਮਿਤ ਬੱਚਤ'], b:['Small savings every month grow into a safety fund. Save first, spend what is left.','हर महीने की छोटी बचत सुरक्षा कोष बन जाती है। पहले बचाएँ, फिर खर्च करें।','ਹਰ ਮਹੀਨੇ ਦੀ ਛੋਟੀ ਬੱਚਤ ਸੁਰੱਖਿਆ ਫੰਡ ਬਣ ਜਾਂਦੀ ਹੈ। ਪਹਿਲਾਂ ਬਚਾਓ, ਫਿਰ ਖਰਚ ਕਰੋ।'],
  q:{p:['What is the best habit?','सबसे अच्छी आदत कौन सी है?','ਸਭ ਤੋਂ ਚੰਗੀ ਆਦਤ ਕਿਹੜੀ ਹੈ?'], o:[['Save every month, even a little','हर महीने थोड़ा भी बचाना','ਹਰ ਮਹੀਨੇ ਥੋੜ੍ਹਾ ਵੀ ਬਚਾਉਣਾ'],['Save only when money is left','जब पैसे बचें तभी बचाना','ਜਦੋਂ ਪੈਸੇ ਬਚਣ ਤਾਂ ਹੀ ਬਚਾਉਣਾ']], a:0}},
 {id:'l2', ic:'📈', t:['Understanding interest','ब्याज को समझें','ਵਿਆਜ ਨੂੰ ਸਮਝੋ'], b:['Interest is the price of using money. If you borrow Rs 1000 at 2% a month, interest is Rs 20 a month.','ब्याज पैसे के उपयोग की कीमत है। 1000 रुपये 2% मासिक पर लें तो ब्याज 20 रुपये महीना होता है।','ਵਿਆਜ ਪੈਸੇ ਦੀ ਵਰਤੋਂ ਦੀ ਕੀਮਤ ਹੈ। 1000 ਰੁਪਏ 2% ਮਹੀਨਾ ਤੇ ਲਵੋ ਤਾਂ ਵਿਆਜ 20 ਰੁਪਏ ਮਹੀਨਾ ਹੁੰਦਾ ਹੈ।'],
  q:{p:['Interest on Rs 1000 at 2% for one month?','1000 रुपये पर 2% से एक महीने का ब्याज?','1000 ਰੁਪਏ ਤੇ 2% ਨਾਲ ਇੱਕ ਮਹੀਨੇ ਦਾ ਵਿਆਜ?'], o:[['Rs 20','20 रुपये','20 ਰੁਪਏ'],['Rs 200','200 रुपये','200 ਰੁਪਏ']], a:0}},
 {id:'l3', ic:'🤝', t:['Borrowing wisely','समझदारी से ऋण','ਸਮਝਦਾਰੀ ਨਾਲ ਕਰਜ਼ਾ'], b:['Borrow only for need or income. Check that the instalment fits your monthly income.','ऋण ज़रूरत या कमाई के लिए ही लें। देखें कि किस्त आपकी मासिक आय में आती है।','ਕਰਜ਼ਾ ਲੋੜ ਜਾਂ ਕਮਾਈ ਲਈ ਹੀ ਲਓ। ਦੇਖੋ ਕਿ ਕਿਸ਼ਤ ਤੁਹਾਡੀ ਮਹੀਨਾਵਾਰ ਆਮਦਨ ਵਿੱਚ ਆਉਂਦੀ ਹੈ।'],
  q:{p:['Before taking a loan, check that...','ऋण लेने से पहले देखें कि...','ਕਰਜ਼ਾ ਲੈਣ ਤੋਂ ਪਹਿਲਾਂ ਦੇਖੋ ਕਿ...'], o:[['The instalment fits my income','किस्त मेरी आय में आती है','ਕਿਸ਼ਤ ਮੇਰੀ ਆਮਦਨ ਵਿੱਚ ਆਉਂਦੀ ਹੈ'],['Others are also borrowing','दूसरे भी ले रहे हैं','ਹੋਰ ਵੀ ਲੈ ਰਹੇ ਹਨ']], a:0}},
 {id:'l4', ic:'⭐', t:['Credit discipline','ऋण अनुशासन','ਕਰਜ਼ਾ ਅਨੁਸ਼ਾਸਨ'], b:['Repaying on time builds trust in the group and the bank, and makes the next loan easier.','समय पर चुकाने से समूह और बैंक का भरोसा बनता है और अगला ऋण आसान होता है।','ਸਮੇਂ ਸਿਰ ਮੋੜਨ ਨਾਲ ਸਮੂਹ ਅਤੇ ਬੈਂਕ ਦਾ ਭਰੋਸਾ ਬਣਦਾ ਹੈ ਅਤੇ ਅਗਲਾ ਕਰਜ਼ਾ ਸੌਖਾ ਹੁੰਦਾ ਹੈ।'],
  q:{p:['What does timely repayment build?','समय पर चुकाने से क्या बनता है?','ਸਮੇਂ ਸਿਰ ਮੋੜਨ ਨਾਲ ਕੀ ਬਣਦਾ ਹੈ?'], o:[['Trust','भरोसा','ਭਰੋਸਾ'],['More interest','ज़्यादा ब्याज','ਵੱਧ ਵਿਆਜ']], a:0}},
 {id:'l5', ic:'📱', t:['Digital banking safely','सुरक्षित डिजिटल बैंकिंग','ਸੁਰੱਖਿਅਤ ਡਿਜੀਟਲ ਬੈਂਕਿੰਗ'], b:['Use only your own phone for banking. Never share your PIN or OTP with anyone, including bank staff.','बैंकिंग केवल अपने फ़ोन से करें। PIN या OTP किसी को न बताएँ, बैंक कर्मचारी को भी नहीं।','ਬੈਂਕਿੰਗ ਸਿਰਫ਼ ਆਪਣੇ ਫ਼ੋਨ ਤੋਂ ਕਰੋ। PIN ਜਾਂ OTP ਕਿਸੇ ਨੂੰ ਨਾ ਦੱਸੋ, ਬੈਂਕ ਕਰਮਚਾਰੀ ਨੂੰ ਵੀ ਨਹੀਂ।'],
  q:{p:['Who can you tell your OTP to?','अपना OTP किसे बता सकते हैं?','ਆਪਣਾ OTP ਕਿਸ ਨੂੰ ਦੱਸ ਸਕਦੇ ਹੋ?'], o:[['No one','किसी को नहीं','ਕਿਸੇ ਨੂੰ ਨਹੀਂ'],['Bank staff on phone','फ़ोन पर बैंक कर्मचारी','ਫ਼ੋਨ ਤੇ ਬੈਂਕ ਕਰਮਚਾਰੀ']], a:0}},
 {id:'l6', ic:'🚨', t:['Avoiding fraud','धोखाधड़ी से बचाव','ਧੋਖਾਧੜੀ ਤੋਂ ਬਚਾਅ'], b:['If a call or message promises a prize or asks you to pay first to get money, it is a fraud. Stop and tell your group.','अगर कोई कॉल या संदेश इनाम का वादा करे या पैसे पाने के लिए पहले पैसे माँगे तो वह धोखा है। रुकें और समूह को बताएँ।','ਜੇ ਕੋਈ ਕਾਲ ਜਾਂ ਸੁਨੇਹਾ ਇਨਾਮ ਦਾ ਵਾਅਦਾ ਕਰੇ ਜਾਂ ਪੈਸੇ ਲੈਣ ਲਈ ਪਹਿਲਾਂ ਪੈਸੇ ਮੰਗੇ ਤਾਂ ਇਹ ਧੋਖਾ ਹੈ। ਰੁਕੋ ਅਤੇ ਸਮੂਹ ਨੂੰ ਦੱਸੋ।'],
  q:{p:['A caller says you won a prize but must pay a fee first. This is...','कोई कहता है इनाम जीता है पर पहले फ़ीस दें। यह है...','ਕੋਈ ਕਹਿੰਦਾ ਹੈ ਇਨਾਮ ਜਿੱਤਿਆ ਪਰ ਪਹਿਲਾਂ ਫ਼ੀਸ ਦਿਓ। ਇਹ ਹੈ...'], o:[['A fraud','धोखा','ਧੋਖਾ'],['A good chance','अच्छा मौका','ਚੰਗਾ ਮੌਕਾ']], a:0}},
 {id:'l7', ic:'🛡', t:['Insurance','बीमा','ਬੀਮਾ'], b:['Insurance protects the family from big shocks like illness or loss of life or crop. A small premium protects a large risk.','बीमा बीमारी, जान या फ़सल के नुकसान जैसे बड़े झटकों से परिवार को बचाता है। छोटा प्रीमियम बड़े जोखिम से बचाता है।','ਬੀਮਾ ਬਿਮਾਰੀ, ਜਾਨ ਜਾਂ ਫ਼ਸਲ ਦੇ ਨੁਕਸਾਨ ਵਰਗੇ ਵੱਡੇ ਝਟਕਿਆਂ ਤੋਂ ਪਰਿਵਾਰ ਨੂੰ ਬਚਾਉਂਦਾ ਹੈ। ਛੋਟਾ ਪ੍ਰੀਮੀਅਮ ਵੱਡੇ ਜੋਖਮ ਤੋਂ ਬਚਾਉਂਦਾ ਹੈ।'],
  q:{p:['Insurance mainly...','बीमा मुख्यतः...','ਬੀਮਾ ਮੁੱਖ ਤੌਰ ਤੇ...'], o:[['Protects against big losses','बड़े नुकसान से बचाता है','ਵੱਡੇ ਨੁਕਸਾਨ ਤੋਂ ਬਚਾਉਂਦਾ ਹੈ'],['Doubles your money','पैसे दोगुने करता है','ਪੈਸੇ ਦੁੱਗਣੇ ਕਰਦਾ ਹੈ']], a:0}},
 {id:'l8', ic:'🏭', t:['Starting a small enterprise','छोटा उद्यम शुरू करना','ਛੋਟਾ ਉੱਦਮ ਸ਼ੁਰੂ ਕਰਨਾ'], b:['Know your costs, your selling price and your customers before you start. Profit = sales minus all costs. Keep a daily record.','शुरू करने से पहले अपनी लागत, बिक्री मूल्य और ग्राहक जानें। लाभ = बिक्री घटा सभी लागत। रोज़ का हिसाब रखें।','ਸ਼ੁਰੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਆਪਣੀ ਲਾਗਤ, ਵੇਚ ਮੁੱਲ ਅਤੇ ਗਾਹਕ ਜਾਣੋ। ਮੁਨਾਫ਼ਾ = ਵਿਕਰੀ ਘਟਾ ਸਾਰੀ ਲਾਗਤ। ਰੋਜ਼ ਦਾ ਹਿਸਾਬ ਰੱਖੋ।'],
  q:{p:['Profit equals...','लाभ बराबर है...','ਮੁਨਾਫ਼ਾ ਬਰਾਬਰ ਹੈ...'], o:[['Sales minus all costs','बिक्री घटा सभी लागत','ਵਿਕਰੀ ਘਟਾ ਸਾਰੀ ਲਾਗਤ'],['Sales plus costs','बिक्री जमा लागत','ਵਿਕਰੀ ਜੋੜ ਲਾਗਤ']], a:0}}
];
function litProgress(){ if(!DB.settings.literacy) DB.settings.literacy={}; return DB.settings.literacy; }
function litAnswer(id,i){ const L=LIT_LESSONS.find(x=>x.id===id); if(!L) return; const ok=(i===L.q.a); litProgress()[id]={done:true, correct:ok, at:todayStr(), tries:((litProgress()[id]||{}).tries||0)+1}; logAudit('LITERACY','Lesson '+id+(ok?' passed':' attempted')); saveDB(); LIT_OPEN=id; render(); }
function litSpeak(id){ const L=LIT_LESSONS.find(x=>x.id===id); if(!L||!window.speechSynthesis) return; try{ speechSynthesis.cancel(); speechSynthesis.speak(makeUtterance(pick3(L.t)+'. '+pick3(L.b), curLang())); }catch(e){} }
let LIT_OPEN='';
function viewAcademy(){
  const pr=litProgress(), done=LIT_LESSONS.filter(l=>pr[l.id]&&pr[l.id].correct).length;
  let html=`<div class="section-title"><h2>🎓 ${esc(stT('Financial Literacy Academy','वित्तीय साक्षरता अकादमी','ਵਿੱਤੀ ਸਾਖਰਤਾ ਅਕੈਡਮੀ'))}</h2></div>
   <div class="card"><b>${done} / ${LIT_LESSONS.length}</b> ${esc(stT('lessons passed','पाठ पूरे','ਪਾਠ ਪੂਰੇ'))}<div style="background:#e5e7eb;height:10px;border-radius:5px;margin-top:6px"><div style="width:${Math.round(done/LIT_LESSONS.length*100)}%;height:10px;border-radius:5px;background:#16a34a"></div></div></div>`;
  html+=LIT_LESSONS.map(l=>{ const p=pr[l.id], open=LIT_OPEN===l.id;
    return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;cursor:pointer" onclick="LIT_OPEN=LIT_OPEN==='${l.id}'?'':'${l.id}';render()"><b>${l.ic} ${esc(pick3(l.t))}</b><span>${p&&p.correct?'✅':p?'↻':'▶'}</span></div>`+
     (open?`<p style="font-size:1.05em">${esc(pick3(l.b))}</p><button class="btn small secondary" onclick="litSpeak('${l.id}')">🔊 ${esc(stT('Listen','सुनें','ਸੁਣੋ'))}</button><div style="margin-top:10px"><b>${esc(pick3(l.q.p))}</b>${l.q.o.map((o,i)=>`<button class="btn secondary" style="display:block;width:100%;margin:6px 0;text-align:left" onclick="litAnswer('${l.id}',${i})">${esc(pick3(o))}</button>`).join('')}</div>${p?`<div class="msg ${p.correct?'ok':'amber'}">${p.correct?esc(stT('Correct!','सही!','ਸਹੀ!')):esc(stT('Try again. Read the lesson once more.','फिर कोशिश करें। पाठ दोबारा पढ़ें।','ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ। ਪਾਠ ਮੁੜ ਪੜ੍ਹੋ।'))}</div>`:''}`:'')+`</div>`; }).join('');
  html+=`<p class="hint">${esc(stT('Progress is kept on this device. Hindi and Punjabi wording should be reviewed by a native speaker before wide use.','प्रगति इसी डिवाइस पर रहती है। बड़े उपयोग से पहले हिंदी व पंजाबी शब्दों की मूल भाषी से समीक्षा कराएँ।','ਤਰੱਕੀ ਇਸੇ ਡਿਵਾਈਸ ਤੇ ਰਹਿੰਦੀ ਹੈ। ਵੱਡੀ ਵਰਤੋਂ ਤੋਂ ਪਹਿਲਾਂ ਹਿੰਦੀ ਅਤੇ ਪੰਜਾਬੀ ਸ਼ਬਦਾਂ ਦੀ ਮੂਲ ਭਾਸ਼ਾ ਬੋਲਣ ਵਾਲੇ ਤੋਂ ਸਮੀਖਿਆ ਕਰਾਓ।'))}</p>`;
  return html;
}

/* ============================================================ DASHBOARD */

/* Dashboard shortcut to the Video Tutorials (presentation only) */
function dashTutorialCard(){
  const btns = TUTORIALS.map(t=>`<button class="btn small secondary" style="margin:3px 4px 3px 0" onclick="tutPlay('${t.id}')">▶ ${esc(pick3(t.title))}</button>`).join('');
  return `<div class="card" style="border-left:4px solid #c2410c;margin-bottom:14px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h3 style="margin:0">🎬 ${esc(T3('Video Tutorials — learn how to use and fill the app','वीडियो ट्यूटोरियल — ऐप कैसे उपयोग करें और भरें','ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ — ਐਪ ਕਿਵੇਂ ਵਰਤਣੀ ਅਤੇ ਭਰਨੀ'))}</h3>
      <button class="btn" style="background:#c2410c" onclick="go('tutorials')">${esc(T3('Open all tutorials','सभी ट्यूटोरियल खोलें','ਸਾਰੇ ਟਿਊਟੋਰੀਅਲ ਖੋਲ੍ਹੋ'))} →</button>
    </div>
    <details style="margin-top:8px"><summary style="cursor:pointer">${esc(T3('Tap a lesson to play it','चलाने के लिए पाठ चुनें','ਚਲਾਉਣ ਲਈ ਪਾਠ ਚੁਣੋ'))}</summary><div style="margin-top:6px">${btns}</div></details>
  </div>`;
}
function viewDashboard(){
  if(isEasy()) return viewEasyHome();
  const totalSavings = activeMembers().reduce((s,m)=>s+memberSavingsBalance(m.id),0);
  const activeLoans = DB.loans.filter(l=>l.status!=='Closed');
  const totalLoanOut = activeLoans.reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
  const overdue = activeLoans.filter(l=>l.nextDueDate && l.nextDueDate<todayStr());
  const loanMemberIds = Array.from(new Set(activeLoans.map(l=>l.memberId)));
  const multiLoanMemberIds = loanMemberIds.filter(mid=>activeLoans.filter(l=>l.memberId===mid).length>1);
  const cifOut = DB.cif.reduce((s,c)=>s+(c.amount||0),0) - 0;
  const monthTx = DB.transactions.filter(t=>monthKey(t.date)===monthKey(todayStr()) && !t.reversed && !t.reversalOf);
  const collection = monthTx.filter(t=>['CASH','BANK'].includes(t.debit)).reduce((s,t)=>s+t.amount,0);
  const iAndE = incomeExpenditure(fyStart(), todayStr());

  let html = `<div class="section-title"><h2>Dashboard</h2><span class="hint">${fmtDate(todayStr())}</span></div>`;
  html += easyModeCard();
  html += healthCard();
  html += remindersCard();
  html += dashTutorialCard();
  html += `<div class="grid cols3" style="margin-bottom:14px">${[['loanhealth','🚦',['Loan Health','ऋण की सेहत','ਕਰਜ਼ੇ ਦੀ ਸਿਹਤ']],['voiceentry','🎤',['Speak the Meeting','बोलकर बैठक भरें','ਬੋਲ ਕੇ ਮੀਟਿੰਗ ਭਰੋ']],['passbooks','📱',['WhatsApp Passbook','व्हाट्सऐप पासबुक','ਵਟਸਐਪ ਪਾਸਬੁੱਕ']],['bankpack','🏛',['Bank-Ready Package','बैंक के लिए फ़ाइल','ਬੈਂਕ ਲਈ ਫ਼ਾਈਲ']],['yearreview','🎉',['Year in Review','साल की झलक','ਸਾਲ ਦੀ ਝਲਕ']],['compare','📊',['Compare Groups','समूहों की तुलना','ਸਮੂਹਾਂ ਦੀ ਤੁਲਨਾ']]].map(x=>`<button class="btn secondary" onclick="go('${x[0]}')">${x[1]} ${esc(pick3(x[2]))}</button>`).join('')}</div>`;
  html += practiceCard();
  if(DB.settings.demoDataLoaded){
    html += `<div class="card"><span class="badge amber">DEMO DATA IN APP</span> &nbsp;<span class="hint">Sample records are loaded so you can explore the app. They're tagged internally and never mixed with real figures.</span>
      &nbsp; <button class="btn small secondary" onclick="clearDemoData()">Clear Demo Data</button></div>`;
  } else if(!DB.members.length){
    html += `<div class="card"><h3>Get Started</h3><p class="hint">Set up your SHG Profile and add members to begin, or explore the app first with sample data.</p>
      <div class="row"><button class="btn" onclick="go('profile')">Set Up SHG Profile</button><button class="btn secondary" onclick="go('members')">Add Members</button><button class="btn secondary" onclick="loadDemoData()">Load Sample Demo Data</button></div></div>`;
  }
  // A gentle once-a-month nudge — on/after the 1st, if this month's statements haven't been
  // marked as sent yet, point the animator at the Monthly Statements screen. This app has no
  // server, so it can never send anything by itself in the background; this banner is the honest
  // substitute for "automatically on the 1st".
  if(activeMembers().length && DB.settings.lastMonthlyStatementsYM!==monthKey(todayStr())){
    html += `<div class="msg amber">It's time to send this month's Savings &amp; Loan statements to members. <a onclick="go('monthlystatements')" style="cursor:pointer">Open Monthly Statements →</a></div>`;
  }
  html += `<div class="grid cols4">
    ${stat('Active Members', activeMembers().length)}
    ${stat('Total Savings', rupee(totalSavings))}
    ${stat('Loan Outstanding', rupee(totalLoanOut))}
    ${stat('Overdue Loans', overdue.length, overdue.length>0)}
    ${stat('Cash Balance', rupee(accountBalance('CASH')))}
    ${stat('Bank Balance', rupee(accountBalance('BANK')))}
    ${stat('UPI Balance', rupee(accountBalance('UPI')))}
    ${stat('CIF Outstanding', rupee(cifOutstanding()))}
    ${stat('This Month Collection', rupee(collection))}
    ${stat('Income (this FY)', rupee(iAndE.income))}
    ${stat('Expenditure (this FY)', rupee(iAndE.expenditure))}
    ${stat('Surplus / (Deficit)', rupee(iAndE.surplus), iAndE.surplus<0)}
    ${stat('SHG Fund', rupee(accountBalance('SHG_FUND')))}
  </div>`;
  html += `<div class="card"><h3>Loan Position</h3><div class="grid cols4">
    ${stat('Total Active Loans', activeLoans.length)}
    ${stat('Members with Loans', loanMemberIds.length)}
    <div class="stat" style="cursor:pointer" onclick="viewMultiLoanMembers()"><div class="lbl">Members with Multiple Loans</div><div class="val">${multiLoanMemberIds.length}</div></div>
    ${stat('Overdue Loans', overdue.length, overdue.length>0)}
  </div>${multiLoanMemberIds.length?`<p class="hint" style="margin-top:8px">Click "Members with Multiple Loans" to see the breakdown.</p>`:''}</div>`;

  if(activeMembers().length){
    const ps = computePanchsutraRange(monthKey(todayStr()), 6);
    const periodLabel = ps.months.length>1 ? (monthLabel(ps.fromYm)+' – '+monthLabel(ps.toYm)) : monthLabel(ps.toYm);
    html += `<div class="card"><h3>Panchsutra — The Five Pillars of a Good SHG</h3>
      <p class="hint">The five DAY-NRLM principles every SHG is expected to follow, averaged over the last ${ps.months.length} month(s) (${periodLabel}) from this SHG's own records — separate from, and never affecting, the configurable Grading score below. The Dashboard always shows this rolling last-6-months view; for a specific single month or a custom period, open <a style="cursor:pointer" onclick="go('grading')">SHG Grading</a>.</p>
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:18px">
        ${panchsutraRadarSVG(ps.sutras)}
      </div>
      <div style="display:flex;justify-content:center;gap:18px;margin-top:6px;font-size:12px;color:var(--muted)">
        <span><span style="display:inline-block;width:12px;height:2px;background:#2E6F9E;vertical-align:middle;margin-right:5px"></span>This SHG</span>
        <span><span style="display:inline-block;width:12px;height:0;border-top:2px dashed #5B6B7A;vertical-align:middle;margin-right:5px"></span>Full compliance (100%)</span>
      </div>
      ${tbl(['Sutra','Score',''], ps.sutras.map(s=>[esc(s.label), rightCell(s.value.toFixed(1)+'%'), badge(s.value>=80?'Good':(s.value>=50?'Needs Attention':'Weak'), s.value>=80?'green':(s.value>=50?'amber':'red'))]))}
      <p class="hint" style="margin-top:6px">Overall Panchsutra Score: <b>${ps.overall.toFixed(1)}%</b> (average of the last ${ps.months.length} month(s))</p>
    </div>`;
  }

  const dq = runDataQuality();
  html += `<div class="card"><h3>Data Quality Snapshot</h3>${dqSummaryRow(dq)}
    <div style="margin-top:8px"><a onclick="go('dataquality')" style="cursor:pointer">Open full Data Quality Check →</a></div></div>`;

  const recent = DB.transactions.slice(-8).reverse();
  html += `<div class="card"><h3>Recent Transactions</h3>`;
  html += recent.length ? tbl(['Date','Voucher','Debit','Credit','Amount','Narration'],
    recent.map(t=>[fmtDate(t.date), t.voucherNo, accountLabel(t.debit), accountLabel(t.credit), rightCell(rupee(t.amount)), esc(t.narration)])) :
    `<div class="empty">No transactions posted yet. Start from Meetings or Transactions.</div>`;
  html += `</div>`;
  return html;
}
function stat(label,val,warn){ return `<div class="stat"><div class="lbl">${esc(label)}</div><div class="val ${warn?'neg':''}">${val}</div></div>`; }
// Dashboard drill-down: every member currently holding more than one active loan, each loan
// still shown independently — never merged into a single member-level figure.
function viewMultiLoanMembers(){
  const activeLoans = DB.loans.filter(l=>l.status!=='Closed');
  const memberIds = Array.from(new Set(activeLoans.map(l=>l.memberId))).filter(mid=>activeLoans.filter(l=>l.memberId===mid).length>1);
  if(!memberIds.length){ alert('No members currently hold more than one active loan.'); return; }
  const rows = memberIds.map(mid=>{
    const loans = activeLoans.filter(l=>l.memberId===mid);
    const totalOS = loans.reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
    const totalDue = memberDueInfos(mid, todayStr()).reduce((s,d)=>s+d.totalDue,0);
    return [esc(memberName(mid)), loans.length, rightCell(rupee(totalOS)), rightCell(totalDue>0.5?rupee(totalDue):'—'),
      `<button class="btn small secondary" onclick="closeModal();viewMemberLoans('${mid}')">Loan IDs</button>`];
  });
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Members with Multiple Loans</h3>
    ${tbl(['Member','No. of Loans','Total O/S','Total Due',''], rows)}`);
}
function rightCell(s){ return '§R§'+s; }
function tbl(headers, rows){
  let h = `<div class="tablewrap"><table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>`;
  rows.forEach(r=>{ h+= '<tr>' + r.map(c=>{
      if(typeof c==='string' && c.startsWith('§R§')) return `<td class="num">${c.slice(3)}</td>`;
      return `<td>${c}</td>`;
    }).join('') + '</tr>'; });
  h += '</tbody></table></div>';
  return h;
}
function fyStart(){
  const d = new Date();
  const [mm,dd] = (DB.profile.financialYearStart||'04-01').split('-').map(Number);
  let y = d.getFullYear();
  const fyThis = new Date(y,mm-1,dd);
  if(d < fyThis) y -= 1;
  return `${y}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`;
}

/* ============================================================ PROFILE */
function viewProfile(){
  const p = DB.profile;
  let html = `<div class="section-title"><h2>SHG Profile</h2></div>`;
  html += `<div class="card"><form onsubmit="return saveProfile(event)">
    <div class="row">
      <div class="field"><label>SHG Name *</label><input required name="name" value="${esc(p.name)}"></div>
      <div class="field"><label>SHG ID</label><input name="shgId" value="${esc(p.shgId)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>State</label><input name="state" value="${esc(p.state)}"></div>
      <div class="field"><label>District</label><input name="district" value="${esc(p.district)}"></div>
      <div class="field"><label>Block</label><input name="block" value="${esc(p.block)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Gram Panchayat</label><input name="gp" value="${esc(p.gp)}"></div>
      <div class="field"><label>Village</label><input name="village" value="${esc(p.village)}"></div>
      <div class="field"><label>VO / CLF</label><input name="voClf" value="${esc(p.voClf)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Formation Date</label><input type="date" name="formationDate" value="${esc(p.formationDate)}"></div>
      <div class="field"><label>Meeting Day</label><select name="meetingDay">${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(d=>`<option ${p.meetingDay===d?'selected':''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>Meeting Frequency</label><select name="meetingFrequency">${['Weekly','Fortnightly','Monthly'].map(d=>`<option ${p.meetingFrequency===d?'selected':''}>${d}</option>`).join('')}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Compulsory Savings per Member per Cycle ₹ <span class="hint">(as per SHG's own rule — used for grading)</span></label><input type="number" min="0" step="1" name="compulsorySavingAmount" value="${p.compulsorySavingAmount||0}"></div>
      <div class="field"><label>Meetings Required per Month <span class="hint">(as per SHG's own rule — editable; used for grading)</span></label><input type="number" min="0" step="0.1" name="meetingsRequiredPerMonth" value="${p.meetingsRequiredPerMonth || (p.meetingFrequency==='Weekly'?4:(p.meetingFrequency==='Fortnightly'?2:1))}"></div>
    </div>
    <div class="row">
      <div class="field"><label>President</label><input name="president" value="${esc(p.president)}"></div>
      <div class="field"><label>Secretary</label><input name="secretary" value="${esc(p.secretary)}"></div>
      <div class="field"><label>Treasurer / Bookkeeper</label><input name="treasurer" value="${esc(p.treasurer)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Contact Details</label><input name="contact" value="${esc(p.contact)}"></div>
      <div class="field"><label>Financial Year Start (MM-DD)</label><input name="financialYearStart" value="${esc(p.financialYearStart)}" placeholder="04-01"></div>
    </div>
    <button class="btn" type="submit">Save Profile</button>
  </form></div>`;

  html += `<div class="card"><h3>Bank Accounts</h3><p class="hint">The SHG's own savings/CC account(s) — the Account Number here is what appears on statements, the Bank Loan Application letter and LokOS export. Mark the one your UPI ID is linked to (a UPI ID always settles into one specific bank account).</p>`;
  html += p.banks.length ? tbl(['Bank','Branch','Account No.','IFSC','UPI ID Linked',''],
    p.banks.map((b,i)=>[esc(b.bank),esc(b.branch),esc(b.accno),esc(b.ifsc), b.upiLinked?(esc(b.upiId||'Yes')+' '+badge('UPI-linked','green')):(b.upiId?esc(b.upiId):'—'),
      `<button class="btn small secondary" onclick="editBankPrompt(${i})">Edit</button> <button class="btn small danger" onclick="removeBank(${i})">Remove</button>`])) :
    `<div class="empty">No bank accounts added.</div>`;
  html += `<div style="margin-top:10px"><button class="btn secondary small" onclick="addBankPrompt()">+ Add Bank Account</button></div></div>`;
  return html;
}
function saveProfile(ev){
  ev.preventDefault();
  const f = new FormData(ev.target);
  for(const [k,v] of f.entries()) DB.profile[k]=v;
  logAudit('EDIT_PROFILE','Updated SHG profile');
  flash('ok','Profile saved.'); render(); return false;
}
function addBankPrompt(){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Add Bank Account</h3>
  <form onsubmit="return addBank(event)">
    <div class="field"><label>Bank Name</label><input name="bank" required></div>
    <div class="field"><label>Branch</label><input name="branch"></div>
    <div class="field"><label>Account Number</label><input name="accno" required></div>
    <div class="field"><label>IFSC</label><input name="ifsc"></div>
    <div class="field"><label>UPI ID linked to this account <span class="hint">(e.g. shgname@upi — leave blank if none)</span></label><input name="upiId" placeholder="e.g. jyotishg@upi"></div>
    <div class="field"><label><input type="checkbox" name="upiLinked" style="width:auto"> This is the account the SHG's UPI ID settles into</label></div>
    <button class="btn" type="submit">Add</button>
  </form>`);
}
// A UPI ID always settles into exactly one specific bank account, so if a UPI ID is entered here
// it MUST be mapped to this bank record (upiLinked forced true — an unlinked UPI ID would be
// ambiguous everywhere UPI receipts are reconciled), and any other bank record's own UPI mapping
// is cleared so there is never more than one "the" UPI-linked account at a time.
function applyUpiMapping(upiId, upiLinkedChecked, banks, excludeIndex){
  upiId = (upiId||'').trim();
  const linked = !!upiId || upiLinkedChecked; // entering a UPI ID implies this is the linked account
  if(linked) banks.forEach((bk,idx)=>{ if(idx!==excludeIndex) bk.upiLinked = false; });
  return { upiId, upiLinked: linked };
}
function addBank(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  const upi = applyUpiMapping(f.get('upiId'), !!f.get('upiLinked'), DB.profile.banks, -1);
  DB.profile.banks.push({bank:f.get('bank'),branch:f.get('branch'),accno:f.get('accno'),ifsc:f.get('ifsc'),upiId:upi.upiId,upiLinked:upi.upiLinked});
  closeModal(); flash('ok','Bank account added.'+(upi.upiId?' UPI ID mapped to this bank account.':'')); render(); return false;
}
function editBankPrompt(i){
  const b = DB.profile.banks[i]; if(!b) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Edit Bank Account</h3>
  <form onsubmit="return saveBankEdit(event,${i})">
    <div class="field"><label>Bank Name</label><input name="bank" required value="${esc(b.bank)}"></div>
    <div class="field"><label>Branch</label><input name="branch" value="${esc(b.branch)}"></div>
    <div class="field"><label>Account Number</label><input name="accno" required value="${esc(b.accno)}"></div>
    <div class="field"><label>IFSC</label><input name="ifsc" value="${esc(b.ifsc)}"></div>
    <div class="field"><label>UPI ID linked to this account</label><input name="upiId" value="${esc(b.upiId||'')}" placeholder="e.g. jyotishg@upi"></div>
    <div class="field"><label><input type="checkbox" name="upiLinked" style="width:auto" ${b.upiLinked?'checked':''}> This is the account the SHG's UPI ID settles into</label></div>
    <button class="btn" type="submit">Save</button>
  </form>`);
}
function saveBankEdit(ev,i){
  ev.preventDefault(); const f=new FormData(ev.target);
  const b = DB.profile.banks[i]; if(!b) return false;
  const upi = applyUpiMapping(f.get('upiId'), !!f.get('upiLinked'), DB.profile.banks, i);
  Object.assign(b, {bank:f.get('bank'),branch:f.get('branch'),accno:f.get('accno'),ifsc:f.get('ifsc'),upiId:upi.upiId,upiLinked:upi.upiLinked});
  closeModal(); flash('ok','Bank account updated.'); render(); return false;
}
function removeBank(i){ if(confirm('Remove this bank account?')){ DB.profile.banks.splice(i,1); render(); } }

/* ============================================================ MEMBERS */
// DAY-NRLM SHG norms: a group is expected to have at least 5 and at most 20 members.
const SHG_MIN_MEMBERS = 5, SHG_MAX_MEMBERS = 20;
function viewMembers(){
  const activeCountNow = activeMembers().length;
  let html = `<div class="section-title"><h2>Member Register</h2><button class="btn" ${activeCountNow>=SHG_MAX_MEMBERS?'disabled title="Maximum '+SHG_MAX_MEMBERS+' members reached (SHG norm) — remove/exit a member before adding a new one"':''} onclick="memberForm()">+ Add Member</button></div>`;
  const live = DB.members.filter(m=>m.status!=='Deleted');
  const deleted = DB.members.filter(m=>m.status==='Deleted');
  if(activeCountNow>=SHG_MAX_MEMBERS) html += `<div class="msg info">This SHG has reached the maximum of ${SHG_MAX_MEMBERS} active members allowed under DAY-NRLM norms — a new member cannot be added unless another member exits/is removed first.</div>`;
  else if(activeCountNow<SHG_MIN_MEMBERS) html += `<div class="msg amber">This SHG currently has only ${activeCountNow} active member(s) — DAY-NRLM norms require a minimum of ${SHG_MIN_MEMBERS}. Add more members to meet the minimum group size.</div>`;
  if(!live.length && !deleted.length){ html += `<div class="card"><div class="empty">No members yet. Add your first member to begin.</div></div>`; return html; }
  html += `<div class="card">`;
  html += live.length ? tbl(['ID','Name','Father/Husband','Mobile','Email','Village','Status','Savings Bal.','Loan O/S',''],
    live.map(m=>[m.id, esc(m.name), esc(m.fatherHusband), esc(m.mobile), esc(m.email||'—'), esc(m.village),
      badge(m.status, m.status==='Active'?'green':(m.status==='Exited'?'red':'amber')),
      rightCell(rupee(memberSavingsBalance(m.id))), rightCell(rupee(memberLoanOutstanding(m.id))),
      `<button class="btn small secondary" onclick="memberForm('${m.id}')">Edit</button> <a style="cursor:pointer;font-size:12px" onclick="go('memberstatement');setTimeout(()=>document.getElementById('msMember').value='${m.id}',0)">Statement</a> <button class="btn small danger" onclick="deleteMemberPrompt('${m.id}')">Delete</button>`
    ])) : `<div class="empty">No members yet. Add your first member to begin.</div>`;
  html += `</div>`;

  html += `<div class="card"><h3>Deleted Members ${deleted.length?('('+deleted.length+')'):''}</h3>`;
  html += deleted.length ? tbl(['ID','Name','Deleted On','Deleted By','Reason',''],
    deleted.map(m=>[m.id, esc(m.name), fmtDate((m.deletedAt||'').slice(0,10)), esc(m.deletedBy||'—'), esc(m.deleteReason||'—'),
      `<button class="btn small secondary" onclick="restoreMember('${m.id}')">Restore</button> <a style="cursor:pointer;font-size:12px" onclick="go('memberstatement');setTimeout(()=>document.getElementById('msMember').value='${m.id}',0)">Statement</a>`]))
    : `<div class="empty">No members have been deleted. Deleting a member never erases their savings/loan history — it only removes them from active lists, and every deletion (with who did it, when, and why) stays listed here so it can be reviewed or reversed.</div>`;
  html += `</div>`;
  return html;
}
function deleteMemberPrompt(id){
  const m = DB.members.find(x=>x.id===id); if(!m) return;
  const sav = memberSavingsBalance(id), loanOs = memberLoanOutstanding(id);
  const hasBalance = sav>0.5 || loanOs>0.5;
  const wouldDropBelowMin = m.status==='Active' && (activeMembers().length-1) < SHG_MIN_MEMBERS;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Delete Member — ${esc(m.name)} (${m.id})</h3>
    <p class="hint">Deleting only removes this member from active lists (attendance, new savings/loan entries, MCP, grading). Their ID, savings/loan history and past transactions are kept exactly as posted, and this deletion is recorded below so it can be reviewed or undone.</p>
    ${hasBalance ? `<div class="msg err">This member still has Savings Balance ${rupee(sav)} and/or Loan Outstanding ${rupee(loanOs)}. Settle these first if possible — or tick below to delete anyway (e.g. the member exited and these are being written off/handled separately).</div>` : ''}
    ${wouldDropBelowMin ? `<div class="msg amber">Deleting this member will bring the SHG to only ${activeMembers().length-1} active member(s), below the DAY-NRLM minimum of ${SHG_MIN_MEMBERS}. You can still proceed (e.g. the group is winding down or merging), but new members should be enrolled soon to restore the minimum group size.</div>` : ''}
    <form onsubmit="return deleteMember(event,'${id}')">
      <div class="field"><label>Reason for Deletion *</label><input name="reason" required placeholder="e.g. Member relocated / left the group / entered by mistake"></div>
      ${hasBalance ? `<div class="field"><label><input type="checkbox" name="force" style="width:auto" required> I confirm deletion despite the outstanding balance above</label></div>` : ''}
      <button class="btn danger" type="submit">Delete Member</button>
    </form>`);
}
function deleteMember(ev,id){
  ev.preventDefault(); const f=new FormData(ev.target);
  const m = DB.members.find(x=>x.id===id); if(!m){ closeModal(); return false; }
  const reason = (f.get('reason')||'').trim();
  if(!reason){ flash('error','A reason is required to delete a member.'); render(); return false; }
  m.statusBeforeDelete = m.status;
  m.status = 'Deleted';
  m.deletedAt = nowStamp();
  m.deletedBy = DB.settings.currentUserName;
  m.deleteReason = reason;
  logAudit('DELETE_MEMBER', id+' ('+m.name+') deleted — '+reason);
  closeModal(); flash('ok','Member deleted. See Deleted Members below to review or restore.'); render();
  return false;
}
function restoreMember(id){
  const m = DB.members.find(x=>x.id===id); if(!m) return;
  m.status = m.statusBeforeDelete || 'Active';
  const prevReason = m.deleteReason;
  m.deletedAt=''; m.deletedBy=''; m.deleteReason=''; m.statusBeforeDelete='';
  logAudit('RESTORE_MEMBER', id+' ('+m.name+') restored (was deleted: '+(prevReason||'')+')');
  flash('ok','Member restored.'); render();
}
function badge(text,cls){ return `<span class="badge ${cls}">${esc(text)}</span>`; }
function memberForm(id){
  if(!id && activeMembers().length>=SHG_MAX_MEMBERS){ flash('error','Cannot add another member — this SHG already has the maximum of '+SHG_MAX_MEMBERS+' active members allowed under DAY-NRLM norms.'); render(); return; }
  const m = id ? DB.members.find(x=>x.id===id) : {id:'', name:'',fatherHusband:'',relation:'W/o',gender:'Female',mobile:'',email:'',village:'',doj:todayStr(),status:'Active',occupation:'',nominee:'',bankAccno:'',bankIfsc:''};
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>${id?'Edit':'Add'} Member</h3>
  <form onsubmit="return saveMember(event,'${id||''}')">
    <div class="row">
      <div class="field"><label>Name *</label><input name="name" required value="${esc(m.name)}"></div>
      <div class="field"><label>Gender</label><select name="gender">${['Female','Male'].map(g=>`<option ${(m.gender||'Female')===g?'selected':''}>${g}</option>`).join('')}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Relation</label><select name="relation">${['W/o','D/o','S/o'].map(r=>`<option ${(m.relation||'W/o')===r?'selected':''}>${r}</option>`).join('')}</select></div>
      <div class="field"><label>${{'W/o':"Husband's",'D/o':"Father's",'S/o':"Father's"}[m.relation||'W/o']} Name</label><input name="fatherHusband" value="${esc(m.fatherHusband)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Mobile</label><input name="mobile" value="${esc(m.mobile)}"></div>
      <div class="field"><label>Email ID</label><input type="email" name="email" value="${esc(m.email||'')}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Village</label><input name="village" value="${esc(m.village)}"></div>
      <div class="field"><label>Date of Joining</label><input type="date" name="doj" value="${esc(m.doj)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Status</label><select name="status">${['Active','Inactive','Exited'].map(s=>`<option ${m.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
      <div class="field"></div>
    </div>
    <div class="row">
      <div class="field"><label>Occupation</label><input name="occupation" value="${esc(m.occupation)}"></div>
      <div class="field"><label>Nominee</label><input name="nominee" value="${esc(m.nominee)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Bank Account No.</label><input name="bankAccno" value="${esc(m.bankAccno)}"></div>
      <div class="field"><label>IFSC</label><input name="bankIfsc" value="${esc(m.bankIfsc)}"></div>
    </div>
    <button class="btn" type="submit">Save Member</button>
  </form>`);
}
function saveMember(ev,id){
  ev.preventDefault(); const f=new FormData(ev.target);
  const data = Object.fromEntries(f.entries());
  if(id){
    Object.assign(DB.members.find(x=>x.id===id), data);
    logAudit('EDIT_MEMBER', id+' updated');
  } else {
    // Re-check the cap at save time too (defensive — memberForm() already blocks opening the form,
    // but DB state can change between opening the modal and submitting it).
    if(activeMembers().length>=SHG_MAX_MEMBERS){ closeModal(); flash('error','Cannot add another member — this SHG already has the maximum of '+SHG_MAX_MEMBERS+' active members allowed under DAY-NRLM norms.'); render(); return false; }
    const dup = DB.members.some(x=>x.name.trim().toLowerCase()===data.name.trim().toLowerCase() && x.fatherHusband.trim().toLowerCase()===(data.fatherHusband||'').trim().toLowerCase());
    const newId = nextId('MEM');
    DB.members.push(Object.assign({id:newId}, data));
    logAudit('ADD_MEMBER', newId+' '+data.name+(dup?' (possible duplicate name)':''));
  }
  closeModal(); flash('ok','Member saved.'); render(); return false;
}

/* ============================================================ MEETINGS (guided workflow) */
// When starting a new meeting, the wizard is shown FIRST and the (often long, especially with
// demo data spanning many months) history table is collapsed behind a toggle instead of sitting
// above it — otherwise a user has to scroll past dozens of past meetings before ever reaching the
// form, which easily reads as "why is this old list showing, where is my new entry".
function meetingsHistoryTableHTML(){
  return DB.meetings.length ? tbl(['Date','Place','Attendance','Savings','Principal','Interest','Fine','Total Collection','New Loans','Expenses','Deposit Made','Recon.','Status',''],
    DB.meetings.slice().reverse().map(mt=>{
      const pct = mt.totalMembers ? Math.round(mt.present/mt.totalMembers*100) : 0;
      // Older meetings (before principal/interest were split) only have a combined totals.repayment.
      const principal = mt.totals.principal!=null ? mt.totals.principal : (mt.totals.repayment||0);
      const interest = mt.totals.interest!=null ? mt.totals.interest : 0;
      const totalCollection = Math.round((mt.totals.savings+principal+interest+mt.totals.fines)*100)/100;
      let recon = '<span class="hint">—</span>';
      if(mt.actualReceived!=null){
        const diff = Math.round((mt.actualReceived-totalCollection)*100)/100;
        recon = diff===0 ? badge('Matched','green') : badge(rupee(Math.abs(diff))+(diff>0?' extra':' short'),'amber');
      }
      return [fmtDate(mt.date), esc(mt.place||'—'), mt.present+'/'+mt.totalMembers+' ('+pct+'%)',
      rightCell(rupee(mt.totals.savings)), rightCell(rupee(principal)), rightCell(rupee(interest)), rightCell(rupee(mt.totals.fines)),
      rightCell('<b>'+rupee(totalCollection)+'</b>'), rightCell(rupee(mt.totals.newLoans)),
      rightCell(rupee(mt.totals.expenses)), mt.bankDeposit&&mt.bankDeposit.amount?rightCell(rupee(mt.bankDeposit.amount)):'—',
      recon, badge('Posted','green'),
      `${mt.absentIds?`<button class="btn small secondary" onclick="viewAttendance('${mt.id}')">Attendance</button> `:''}<button class="btn small secondary" onclick="viewMeetingDetail('${mt.id}')">Details</button>`];
    })) :
    `<div class="empty">No meetings recorded yet.</div>`;
}
function viewMeetings(){
  let html = `<div class="section-title"><h2>SHG Meetings</h2><div class="row"><button class="btn secondary" onclick="depositToBankForm()">Transfer Funds</button>${ROUTE==='meetingnew'?'':'<button class="btn" onclick="startNewMeeting()">+ Conduct New Meeting</button>'}</div></div>`;
  if(ROUTE==='meetingnew'){
    html += meetingWorkflow();
    html += `<div class="card" style="margin-top:14px"><details><summary style="cursor:pointer;font-weight:600;color:var(--navy-2)">Past Meetings (${DB.meetings.length}) — tap to view</summary><div style="margin-top:10px">${meetingsHistoryTableHTML()}</div></details></div>`;
  } else {
    html += `<div class="card">${meetingsHistoryTableHTML()}</div>`;
  }
  return html;
}
function viewAttendance(meetingId){
  const mt = DB.meetings.find(x=>x.id===meetingId); if(!mt) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Attendance — ${fmtDate(mt.date)}</h3>
    <div class="grid cols2">
      <div><h4>Present (${(mt.presentIds||[]).length})</h4>${(mt.presentIds||[]).map(id=>`<div>${esc(memberName(id))}</div>`).join('')||'<div class="hint">—</div>'}</div>
      <div><h4>Absent (${(mt.absentIds||[]).length})</h4>${(mt.absentIds||[]).map(id=>`<div>${esc(memberName(id))}</div>`).join('')||'<div class="hint">—</div>'}</div>
    </div>`);
}
// Reconstructs BOTH a member-wise and a loan-wise breakdown of one posted meeting straight
// from the transaction ledger (grouped by meetingId), never from a separately-stored summary
// — so it can never drift from the actual postings, and each loan's contribution stays visible
// even when a member repaid more than one loan in the same meeting.
function viewMeetingDetail(meetingId){
  const mt = DB.meetings.find(x=>x.id===meetingId); if(!mt) return;
  const txns = DB.transactions.filter(t=>t.meetingId===meetingId);
  const memberIds = Array.from(new Set(txns.map(t=>t.memberId).filter(Boolean)));
  const memberRows = memberIds.map(mid=>{
    const mine = txns.filter(t=>t.memberId===mid);
    const sav = mine.filter(t=>t.credit==='MEMBER_SAVINGS').reduce((s,t)=>s+t.amount,0);
    const prin = mine.filter(t=>t.credit==='MEMBER_LOANS').reduce((s,t)=>s+t.amount,0);
    const int_ = mine.filter(t=>t.credit==='INTEREST_INCOME').reduce((s,t)=>s+t.amount,0);
    const fine = mine.filter(t=>t.credit==='FINE_INCOME').reduce((s,t)=>s+t.amount,0);
    return [esc(memberName(mid)), rightCell(rupee(sav)), rightCell(rupee(prin+int_)), rightCell(rupee(fine)), rightCell('<b>'+rupee(sav+prin+int_+fine)+'</b>')];
  });
  const loanTx = txns.filter(t=>t.loanId && (t.credit==='MEMBER_LOANS'||t.credit==='INTEREST_INCOME'));
  const loanIds = Array.from(new Set(loanTx.map(t=>t.loanId)));
  const loanRows = loanIds.map(lid=>{
    const mine = loanTx.filter(t=>t.loanId===lid);
    const prin = mine.filter(t=>t.credit==='MEMBER_LOANS').reduce((s,t)=>s+t.amount,0);
    const int_ = mine.filter(t=>t.credit==='INTEREST_INCOME').reduce((s,t)=>s+t.amount,0);
    const memberId = mine[0].memberId;
    return [esc(memberName(memberId)), lid, rightCell(rupee(prin)), rightCell(rupee(int_)), rightCell('<b>'+rupee(prin+int_)+'</b>'), rightCell(rupee(loanOutstanding(lid).principal))];
  });
  const nonMember = txns.filter(t=>!t.memberId);
  // Decision/Responsible/Target/Status are newer, optional fields on each minutes item — a meeting
  // posted before they existed simply has none of them, so each is only shown when present.
  const apForMeeting = (DB.actionPoints||[]).filter(a=>a.meetingId===meetingId);
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Meeting Details — ${fmtDate(mt.date)}${mt.place?(' — '+esc(mt.place)):''}</h3>
    <p class="hint">Present: ${mt.present}/${mt.totalMembers}${mt.postedBy?(' · Posted by '+esc(mt.postedBy)+(mt.postedAt?(' on '+fmtDate(mt.postedAt.slice(0,10))):'')):''}${mt.nextMeetingDate?(' · Next Meeting: '+fmtDate(mt.nextMeetingDate)):''}</p>
    ${mt.minutes && mt.minutes.length ? `<h4>Minutes of Meeting</h4>${mt.minutes.map((a,i)=>`<div class="qcard" style="margin-bottom:6px"><b>${i+1}. ${esc(a.topic||'(untitled)')}</b><div class="hint" style="margin-top:3px">${esc(a.discussion||'')}</div>
      ${(a.decision||a.responsible||a.targetDate||a.status) ? `<div class="hint" style="margin-top:3px">${a.decision?('<b>Decision:</b> '+esc(a.decision)+' '):''}${a.responsible?('<b>Responsible:</b> '+esc(a.responsible)+' '):''}${a.targetDate?('<b>Target:</b> '+fmtDate(a.targetDate)+' '):''}${a.status?('<b>Status:</b> '+esc(a.status)):''}</div>` : ''}</div>`).join('')}` : ''}
    ${mt.enterprise ? `<h4>Enterprise / Livelihood Review</h4><div class="qcard">${['sales','purchases','expenses','profit','stock','workingCapital','problems','nextPlan'].filter(k=>mt.enterprise[k]).map(k=>`<div style="font-size:13px"><b>${esc(k)}:</b> ${esc(mt.enterprise[k])}</div>`).join('')}</div>` : ''}
    ${apForMeeting.length ? `<h4 style="margin-top:12px">Action Points from this Meeting</h4>${tbl(['Action/Decision','Responsible','Target Date','Status'], apForMeeting.map(ap=>[esc(ap.topic+(ap.decision?(' — '+ap.decision):'')), esc(ap.responsible||'—'), ap.targetDate?fmtDate(ap.targetDate):'—', badge(ap.status, ap.status==='Completed'?'green':'amber')]))}` : ''}
    <h4>Member-wise</h4>${memberRows.length ? tbl(['Member','Savings','Loan Repayment','Fine','Total'], memberRows) : '<div class="empty">No member-wise transactions.</div>'}
    ${loanRows.length ? `<h4 style="margin-top:12px">Loan-wise</h4>${tbl(['Member','Loan ID','Principal','Interest','Total','Loan O/S Now'], loanRows)}` : ''}
    ${nonMember.length ? `<h4 style="margin-top:12px">Other Entries (New Loan / Expenses)</h4>${tbl(['Type','Debit','Credit','Amount','Narration'],
      nonMember.map(t=>[t.type, accountLabel(t.debit), accountLabel(t.credit), rightCell(rupee(t.amount)), esc(t.narration)]))}` : ''}
    ${mt.bankDeposit && mt.bankDeposit.amount ? `<div class="msg info" style="margin-top:10px">Cash of ${rupee(mt.bankDeposit.amount)} was deposited to bank as part of this meeting.</div>` : ''}`);
}
// ---------------- Smart Meeting helpers (additive — Financial Snapshot, Smart Agenda, Previous
// Action Points, Issues Requiring Attention, Decisions & Follow-up). These never post anything to
// the ledger and never duplicate a figure already computed by the accounting engine — they only
// READ existing data (memberDueInfos, accountBalance, runDataQuality, bankLoanDueReminders, ...)
// and present it to the Secretary so nothing already known has to be retyped. ----------------
// Adds n (whole) calendar days to dateStr — n may be negative to go backwards. Renamed from the
// original subDaysStr(dateStr,n) (which actually ADDED n, so calling it with a negative n to go
// backwards read oddly) purely for clarity; the arithmetic itself is unchanged.
function addDaysStr(dateStr, n){
  const d = new Date((dateStr||todayStr())+'T00:00:00');
  d.setDate(d.getDate()+n);
  return d.toISOString().slice(0,10);
}
// Unfinished (not yet Completed) action points, oldest first — shown at the start of every
// meeting and carried forward automatically into the next meeting's agenda. Action points are
// forward-looking follow-ups, not point-in-time ledger balances, so — unlike the Financial
// Snapshot below — they are intentionally not filtered by the selected Meeting Date.
function carriedActionPoints(){
  return (DB.actionPoints||[]).filter(a=>a.status!=='Completed').sort((a,b)=>(a.createdDate||'')<(b.createdDate||'')?-1:1);
}
// A loan's principal outstanding AS OF A GIVEN DATE — i.e. ignoring any disbursement/repayment
// posted after that date. This deliberately does NOT reuse the shared loanOutstanding(loanId)
// (used everywhere else in the app for the loan's CURRENT/live outstanding, as of now) — that
// function has no date parameter and is relied on by dozens of other screens for "now", so it is
// never touched here. This is a separate, narrowly-scoped calculation used only by the Financial
// Snapshot, built from the exact same underlying ledger (accountBalance with upToDate), so a
// backdated meeting shows the loan position as it genuinely stood on that date, not today's.
function loanOutstandingAsOf(loanId, asOfDate){
  return Math.max(0, Math.round(accountBalance('MEMBER_LOANS',{loanId, upToDate:asOfDate})*100)/100);
}
// Ledger-true test for whether a loan should be treated as active/relevant AS OF a given date —
// deliberately NEVER uses the loan's CURRENT status field alone: a loan closed today may still
// have been genuinely outstanding on an earlier meeting date (it must still appear for that
// historical meeting), and a loan disbursed after the selected date must never appear at all. A
// loan counts as relevant as of asOfDate when it had already been disbursed by that date AND its
// ledger-derived outstanding principal — computed strictly from transactions dated on or before
// asOfDate via loanOutstandingAsOf() above — was still greater than zero at that date, regardless
// of what loan.status says right now. This is pure ledger truth, so it is automatically correct
// for every combination the date audit calls out: historical loans later closed, loans disbursed
// after the selected date, and ordinary current-date use (today behaves exactly like the old
// status-based check in all normal cases, since a Closed loan's ledger outstanding is already 0).
function loanRelevantAsOf(loan, asOfDate){
  const disb = loan.disbursementDate || loan.sanctionDate || '';
  if(!disb || disb > asOfDate) return false;
  return loanOutstandingAsOf(loan.id, asOfDate) > 0.5;
}
// True once a loan already has at least one un-reversed transaction dated AFTER asOfDate. Used to
// block operations (foreclosure in particular) that would otherwise rewrite a loan's position at
// an earlier date while later, already-posted entries exist for it — doing so safely would require
// re-deriving every later entry, which this app deliberately does not attempt; it blocks instead
// of producing an inconsistent record (per the historical-foreclosure safety rule).
function loanHasActivityAfter(loanId, asOfDate){
  return DB.transactions.some(t=>!t.reversed && t.loanId===loanId && t.date>asOfDate);
}
// Returns a human (bilingual-friendly, plain-English) reason string if foreclosing this loan as of
// asOfDate cannot be done safely, or null if it is safe to proceed. Only backdated foreclosures
// (asOfDate before today) with later activity already on record are blocked — an ordinary,
// present-dated foreclosure is never affected by this check.
function foreclosureBlockedReason(loanId, asOfDate){
  if(!asOfDate || asOfDate>=todayStr()) return null;
  if(loanHasActivityAfter(loanId, asOfDate)){
    return 'This loan already has transaction(s) recorded after '+fmtDate(asOfDate)+'. Foreclosing it as of an earlier date would conflict with those later entries, so this cannot be done safely here. Post the foreclosure at today’s date instead, or correct/reverse the later entries first. / इस ऋण में '+fmtDate(asOfDate)+' के बाद की प्रविष्टियाँ पहले से मौजूद हैं, इसलिए इस पुरानी तिथि पर फोरक्लोज़र सुरक्षित रूप से नहीं किया जा सकता।';
  }
  return null;
}
// Everything in "Automatic Financial Snapshot" — Members/Attendance, Savings, Loan Outstanding,
// Amount Due, Overdue Amount, Cash/Bank Balance — derived entirely from the existing accounting
// engine and memberDueInfos(), never a separate parallel calculation and never asked of the user.
// Every figure here is calculated AS OF asOfDate (the selected Meeting Date), using the ledger's
// own upToDate filter (accountBalance's third argument), so a backdated meeting shows the SHG's
// true historical position on that date rather than today's — this never changes any OTHER
// screen's figures, which keep reading the CURRENT balance exactly as before.
function computeMeetingFinancialSnapshot(asOfDate){
  asOfDate = asOfDate || todayStr();
  const members = activeMembers();
  const totalSavings = accountBalance('MEMBER_SAVINGS', {upToDate:asOfDate});
  let overdueAmount=0, totalDue=0, dueLoanCount=0;
  members.forEach(m=> memberDueInfos(m.id, asOfDate).forEach(d=>{
    if(d.totalDue>0.5){ totalDue += d.totalDue; dueLoanCount++; }
    overdueAmount += (d.arrears||0);
  }));
  // Every loan that existed by asOfDate (regardless of its CURRENT status — a loan since closed
  // may still have had a balance on that earlier date, and must still be counted here).
  const loanOutstandingTotal = DB.loans
    .filter(l=>(l.disbursementDate||l.sanctionDate||'')<=asOfDate)
    .reduce((s,l)=>s+loanOutstandingAsOf(l.id, asOfDate), 0);
  const cash = accountBalance('CASH', {upToDate:asOfDate}), bank = accountBalance('BANK', {upToDate:asOfDate}), upi = accountBalance('UPI', {upToDate:asOfDate});
  // "Not saved recently" is a simple, data-derived proxy for overdue savings — no savings
  // transaction from this member in the 45 days immediately before asOfDate (roughly one meeting
  // cycle + grace) — not an official NRLM rule, just a practical flag for the Secretary to look
  // into. A savings transaction dated AFTER asOfDate (e.g. a later meeting already posted ahead
  // of this backdated one) is deliberately ignored, so this still reflects what was actually
  // known as of the selected Meeting Date, not knowledge from the future.
  const cutoff = addDaysStr(asOfDate, -45);
  const notSavingRecently = members.filter(m=>{
    const lastSavingsDateUpToMeeting = DB.transactions
      .filter(t=>!t.reversed && !t.reversalOf && t.memberId===m.id && t.type==='Savings' && t.date<=asOfDate)
      .map(t=>t.date).sort().pop();
    return !lastSavingsDateUpToMeeting || lastSavingsDateUpToMeeting < cutoff;
  });
  return { totalMembers:members.length, totalSavings:Math.round(totalSavings*100)/100,
    loanOutstandingTotal:Math.round(loanOutstandingTotal*100)/100, totalDue:Math.round(totalDue*100)/100,
    overdueAmount:Math.round(overdueAmount*100)/100, dueLoanCount, cash, bank, upi,
    notSavingRecently, openActionPointsCount: carriedActionPoints().length };
}
// A short, practical list of exceptions worth raising at this meeting — used both to highlight
// the relevant Smart Agenda items and to auto-suggest "Issues Requiring Attention" agenda items
// (point 7) that the Secretary can accept, edit or remove like any other agenda item. Deliberately
// bounded (top data-quality issues only) rather than dumping the full Data Quality report, so the
// agenda stays usable rather than flooded.
function computeMeetingIssues(asOfDate, snapshot){
  asOfDate = asOfDate || todayStr();
  snapshot = snapshot || computeMeetingFinancialSnapshot(asOfDate);
  const issues = [];
  if(snapshot.notSavingRecently.length) issues.push({sev:'amber', cat:'Savings',
    text: snapshot.notSavingRecently.length+' member(s) have not saved recently: '+snapshot.notSavingRecently.map(m=>m.name).join(', ')+'.'});
  if(snapshot.overdueAmount>0.5) issues.push({sev:'red', cat:'Loan Matters',
    text:'Loan arrears outstanding: '+rupee(snapshot.overdueAmount)+' across '+snapshot.dueLoanCount+' loan(s).'});
  else if(snapshot.dueLoanCount>0) issues.push({sev:'amber', cat:'Loan Matters',
    text: snapshot.dueLoanCount+' loan instalment(s) due this meeting, totalling '+rupee(snapshot.totalDue)+'.'});
  if(snapshot.cash<0) issues.push({sev:'red', cat:'SHG Accounts & Cash Position', text:'Cash balance is negative — needs reconciliation before this meeting is posted.'});
  if(snapshot.bank<0) issues.push({sev:'red', cat:'SHG Accounts & Cash Position', text:'Bank balance is negative — needs reconciliation before this meeting is posted.'});
  // Due as of the selected Meeting Date, not necessarily today — see bankLoanDueReminders()'s own
  // comment for why its (optional, backward-compatible) asOfDate parameter exists.
  const bankDue = bankLoanDueReminders(asOfDate);
  if(bankDue.length) issues.push({sev:'amber', cat:'Bank & Government Schemes',
    text: bankDue.length+' Bank CC/TL facility due reminder(s) pending ('+bankDue.map(b=>b.loan.id).join(', ')+').'});
  runDataQuality().filter(dq=>dq.sev==='red').slice(0,3).forEach(dq=> issues.push({sev:'red', cat:'Problems & Suggestions', text:dq.text}));
  return issues;
}
// Inner markup for the Financial Snapshot card — factored out of meetingWorkflow() so the exact
// same markup is used both on first render and when onMeetingDateChange() live-refreshes it.
function renderFinancialSnapshotBlock(snapshot){
  return `<h4 style="margin-top:0">📊 Automatic Financial Snapshot <span class="hint" style="font-weight:normal">(as of the selected Meeting Date — nothing to enter, calculated from existing records)</span></h4>
    <div class="grid cols4">
      ${stat('Members / Attendance', snapshot.totalMembers)}
      ${stat('Total Savings', rupee(snapshot.totalSavings))}
      ${stat('Loan Outstanding', rupee(snapshot.loanOutstandingTotal))}
      ${stat('Amount Due', rupee(snapshot.totalDue))}
      ${stat('Overdue Amount (Arrears)', rupee(snapshot.overdueAmount))}
      ${stat('Cash Balance', rupee(snapshot.cash))}
      ${stat('Bank Balance', rupee(snapshot.bank + snapshot.upi))}
      ${stat('New Loan Requests', 'To be recorded')}
      ${stat('Pending Actions', snapshot.openActionPointsCount)}
    </div>
    ${snapshot.notSavingRecently.length ? `<p class="hint" style="margin-top:6px">⚠ Not saved in the 45 days up to the Meeting Date: ${snapshot.notSavingRecently.map(m=>esc(m.name)).join(', ')}</p>` : ''}`;
}
// Inner markup for Step 4's "Members with Repayment Due" summary table — factored out for the
// same live-refresh reason as renderFinancialSnapshotBlock() above.
function renderDueSummaryBlock(dueList){
  return dueList.length ? `<div class="card"><h4 style="margin-top:0">Members with Repayment Due (${dueList.length} loan(s))</h4>
      ${tbl(['Member','Loan ID','Current Instalment (P+I)','Arrears (P+I)','Total Principal Due','Total Interest Due','Total Amount Due'],
        dueList.map(x=>[esc(x.m.name), x.d.loan.id,
          rightCell(rupee(x.d.principalDue)+' + '+rupee(x.d.interestDue)),
          rightCell(x.d.arrears>0?(rupee(x.d.arrearsPrincipal)+' + '+rupee(x.d.arrearsInterest)):'—'),
          rightCell(rupee(x.d.totalPrincipalDue)), rightCell(rupee(x.d.totalInterestDue)),
          rightCell('<b>'+rupee(x.d.totalDue)+'</b>')]))}
      <p class="hint" style="margin-top:6px">Total Principal Due + Total Interest Due always equals Total Amount Due. Use "Fill Due Amounts" below each member to apply these — you can still edit before posting.</p>
    </div>` : `<div class="card"><div class="empty">No repayments currently due.</div></div>`;
}
// Live-refreshes everything that is calculated AS OF the Meeting Date (Financial Snapshot, Smart
// Agenda highlighting, Step 4's due summary) whenever that date is changed — called alongside the
// pre-existing reloadMeetingDueDate() (which refreshes each loan-wise repayment card) via
// onMeetingDateChange() below. Purely a read/recompute — never mutates MEETING_AGENDA, never posts.
function reloadMeetingSmartData(newDate){
  newDate = newDate || todayStr();
  const snapshot = computeMeetingFinancialSnapshot(newDate);
  const issues = computeMeetingIssues(newDate, snapshot);
  MEETING_HOT_TOPICS = new Set(issues.map(i=>i.cat));
  if(carriedActionPoints().length) MEETING_HOT_TOPICS.add('Opening of Meeting');
  const snapEl = document.getElementById('financialSnapshotBlock');
  if(snapEl) snapEl.innerHTML = renderFinancialSnapshotBlock(snapshot);
  const dueEl = document.getElementById('meetingDueSummaryBlock');
  if(dueEl){
    const dueList = [];
    activeMembers().forEach(m=> memberDueInfos(m.id, newDate).forEach(d=>{ if(d.totalDue>0.5) dueList.push({m,d}); }));
    dueEl.innerHTML = renderDueSummaryBlock(dueList);
  }
  // Re-generate the auto-suggested "Issue Requiring Attention" items for the newly selected date —
  // see refreshSuggestedIssueItems()'s own comment for exactly what counts as "untouched" and is
  // therefore safe to refresh, versus anything the Secretary has started filling in, which is
  // always left exactly as it is.
  refreshSuggestedIssueItems(newDate, issues);
  // Smart Agenda highlighting follows MEETING_HOT_TOPICS — refresh the agenda cards so badges
  // reflect the newly selected date, without discarding anything the Secretary has already typed
  // (refreshAgendaUI() re-renders strictly from the current MEETING_AGENDA, mutated above only for
  // the untouched suggested items).
  refreshAgendaUI();
}
// Tracks the Meeting Date last applied to the wizard (as opposed to whatever the date input shows
// right now) — set in startNewMeeting()/meetingWorkflow() and updated at the end of
// onMeetingDateChange() once a date change is actually applied. Used only to restore the input if
// the user cancels a date change that would have cleared already-entered financial figures.
let MEETING_LAST_DATE = todayStr();
// True if any date-dependent financial field anywhere in the wizard currently holds a non-zero
// value — savings, fine, withdrawal, loan principal/interest paid, new loan amount, expense amount,
// or deposit amount. Used to decide whether changing the Meeting Date needs the user's confirmation
// (point 8) before anything is recalculated/cleared.
function meetingHasEnteredFinancialData(){
  const prefixes = ['sav_','fine_','wd_','rp_','ri_'];
  let found = false;
  prefixes.forEach(p=>{
    document.querySelectorAll('input[name^="'+p+'"]').forEach(el=>{ if((parseFloat(el.value)||0)>0) found = true; });
  });
  ['newloan_amount','exp_amount','depositAmount'].forEach(name=>{
    const el = document.querySelector('[name="'+name+'"]');
    if(el && (parseFloat(el.value)||0)>0) found = true;
  });
  return found;
}
// Clears every date-dependent financial entry in the wizard (but leaves Place, Collect-In,
// Minutes/Agenda, Enterprise discussion and the new-loan member/purpose/rate/instalment choices
// untouched) — used when the user confirms a Meeting Date change after already entering figures
// for the previous date, per point 8's "recalculate/clear date-dependent financial entries" option.
function clearMeetingFinancialEntries(){
  ['sav_','fine_','wd_','rp_','ri_'].forEach(p=>{
    document.querySelectorAll('input[name^="'+p+'"]').forEach(el=>{ if(!el.disabled) el.value=''; });
  });
  document.querySelectorAll('input[id^="foreclose_"]').forEach(chk=>{ if(chk.checked){ chk.checked=false; meetingToggleForeclose(chk.id.replace('foreclose_',''), ''); } });
  const newloanAmt = document.querySelector('[name="newloan_amount"]'); if(newloanAmt) newloanAmt.value='';
  const expAmt = document.querySelector('[name="exp_amount"]'); if(expAmt) expAmt.value='';
  const depAmt = document.querySelector('[name="depositAmount"]'); if(depAmt) depAmt.value='';
  const actualEl = document.getElementById('actualReceived'); if(actualEl) actualEl.value='';
  meetingCalcGrandTotal();
}
// Fully regenerates Step 4's loan-wise repayment cards for the given date — necessary (not just a
// cell-patch) because the SET of loans/members shown can itself change with the date: a loan
// closed today may need to reappear for an earlier date, and a loan not yet disbursed as of an
// earlier date must disappear. Always safe to call even with nothing entered yet.
function refreshLoanRepaymentCards(newDate){
  const el = document.getElementById('loanRepaymentCardsBlock'); if(!el) return;
  const membersWithLoans = activeMembers().filter(m=>memberDueInfos(m.id, newDate).length>0);
  el.innerHTML = membersWithLoans.length ? membersWithLoans.map(m=>renderLoanRepaymentCard(m, newDate)).join('') : '';
}
// Refreshes every member's "Savings Balance as on Meeting Date" display in Step 3.
function refreshMemberSavingsBalances(newDate){
  activeMembers().forEach(m=>{
    const el = document.getElementById('savbal_'+m.id);
    if(el) el.textContent = rupee(memberSavingsBalance(m.id, newDate));
  });
}
// Shows/hides the bilingual future-date banner in Step 1.
function refreshFutureDateWarning(newDate){
  const el = document.getElementById('futureDateWarning');
  if(el) el.style.display = (newDate > todayStr()) ? '' : 'none';
}
// Single onchange handler for the Meeting Date field — the one place that keeps EVERY date-
// dependent figure in the wizard (Financial Snapshot, Smart Issues/Agenda, Savings balances, Loan
// Repayment cards & due summary, future-date warning) synchronised with whichever date is selected.
// If financial figures have already been typed in for the previous date, the user is warned and
// asked to confirm before those figures are cleared and everything is recalculated for the new
// date — a repayment amount computed for one date must never be silently carried over and posted
// against a different date.
function onMeetingDateChange(newDate){
  const dateInput = document.getElementById('meetingDate');
  if(meetingHasEnteredFinancialData()){
    const ok = confirm('Changing the Meeting Date may change dues and balances. Date-dependent financial entries already typed in (Savings, Fine, Withdrawal, Loan Repayment, New Loan, Expenses, Deposit) will be cleared so they can be re-entered correctly for the new date.\n\nContinue?\n\n/ बैठक की तिथि बदलने से देय राशि व शेष बदल सकते हैं। पहले से भरी गई तिथि-निर्भर वित्तीय प्रविष्टियाँ (बचत, जुर्माना, निकासी, ऋण चुकौती, नया ऋण, व्यय, जमा) हटा दी जाएँगी ताकि नई तिथि के लिए सही ढंग से पुनः दर्ज की जा सकें।\n\nजारी रखें?');
    if(!ok){
      if(dateInput) dateInput.value = MEETING_LAST_DATE;
      return;
    }
    clearMeetingFinancialEntries();
  }
  MEETING_LAST_DATE = newDate;
  reloadMeetingDueDate(newDate);
  reloadMeetingSmartData(newDate);
  refreshLoanRepaymentCards(newDate);
  refreshMemberSavingsBalances(newDate);
  refreshFutureDateWarning(newDate);
}
// Set once per full render of the meeting wizard (meetingWorkflow()) and read by
// renderAgendaList() to highlight the standard agenda items that current data makes relevant —
// a pure read-only flag, never a mutation of MEETING_AGENDA itself.
let MEETING_HOT_TOPICS = new Set();
// Builds a fresh meeting's starting agenda: the standard bilingual agenda (extended with the new,
// always-editable Decision/Responsible/Target Date/Status fields), PLUS one Follow-up item per
// still-open action point carried forward from a previous meeting (point 2/8), PLUS one suggested
// "Issue Requiring Attention" item per current exception (point 7) — every added item stays a
// completely ordinary, editable/removable agenda item, nothing here is posted anywhere.
function buildAgendaWithFollowups(){
  const base = freshMeetingAgenda().map(it=>Object.assign({decision:'', responsible:'', targetDate:'', status:''}, it));
  carriedActionPoints().forEach(ap=>{
    base.push({ topic:'Follow-up on Previous Action / पिछली कार्यवाही पर अनुवर्ती — '+(ap.topic||''),
      discussion: ap.decision||'', decision:'', responsible: ap.responsible||'', targetDate: ap.targetDate||'', status:'Open', apId: ap.id });
  });
  computeMeetingIssues(todayStr()).forEach(iss=>{
    base.push({ topic:ISSUE_ITEM_TOPIC, discussion: iss.text,
      decision:'', responsible:'', targetDate:'', status:'Open', suggested:true, origText: iss.text, issueCat: iss.cat });
  });
  return base;
}
// The exact, constant topic text every auto-suggested "Issue Requiring Attention" item carries
// (both languages together, like every other agenda item) — used to recognise one of these items
// again later, including after a Meeting Date change.
const ISSUE_ITEM_TOPIC = 'Issue Requiring Attention / ध्यान देने योग्य विषय';
// A suggested issue item counts as "untouched" — i.e. still exactly what the app auto-generated,
// nothing the Secretary has started working on — only when EVERY field is still at its
// auto-generated default: the topic/wording were never edited (discussion still matches origText,
// the exact text it was created with), and Decision/Responsible/Target Date/Status are all still
// blank. Anything else (a reworded discussion, a Decision typed in, a Responsible person or Target
// Date filled in, or a Status changed) marks it as touched, and it is then never auto-removed,
// auto-updated or duplicated against — the Secretary's own entry always wins.
function isUntouchedSuggestedItem(item){
  return !!item.suggested && item.topic===ISSUE_ITEM_TOPIC && item.discussion===item.origText &&
    !(item.decision||'').trim() && !(item.responsible||'').trim() && !(item.targetDate||'').trim() &&
    (item.status==='' || item.status==='Open');
}
// Regenerates the auto-suggested "Issue Requiring Attention" items for the given (newly selected)
// Meeting Date: every UNTOUCHED suggested item is dropped and replaced with a fresh set computed
// for that date (so stale figures/resolved exceptions disappear and newly-arisen ones appear); any
// suggested item the Secretary has started editing in ANY way is left completely untouched and is
// never duplicated — if its exact wording still matches one of the freshly computed issues, that
// issue is simply not re-added as a second item. Never touches Follow-up items (carried-forward
// action points) or any manually added/edited agenda item — only items created by this same
// mechanism, and only while they remain exactly as generated.
function refreshSuggestedIssueItems(newDate, issues){
  issues = issues || computeMeetingIssues(newDate);
  const touchedTexts = new Set(MEETING_AGENDA.filter(a=>a.suggested && !isUntouchedSuggestedItem(a)).map(a=>a.discussion));
  MEETING_AGENDA = MEETING_AGENDA.filter(item=>!isUntouchedSuggestedItem(item));
  issues.forEach(iss=>{
    if(touchedTexts.has(iss.text)) return; // already represented by an item the Secretary has touched — never add a duplicate
    MEETING_AGENDA.push({ topic:ISSUE_ITEM_TOPIC, discussion: iss.text,
      decision:'', responsible:'', targetDate:'', status:'Open', suggested:true, origText: iss.text, issueCat: iss.cat });
  });
}
// Closing summary (point 8) — read live from MEETING_AGENDA (kept current by updateAgendaField()
// as the Secretary types), never from a separate counter that could drift out of sync.
function meetingDecisionsSummary(){
  const items = MEETING_AGENDA||[];
  const withDecision = items.filter(i=>(i.decision||'').trim());
  const actionItems = items.filter(i=>(i.responsible||'').trim() || (i.targetDate||'').trim());
  const completed = items.filter(i=>i.status==='Completed');
  const pending = actionItems.filter(i=>i.status!=='Completed');
  const responsibleMembers = Array.from(new Set(items.map(i=>(i.responsible||'').trim()).filter(Boolean)));
  const targetDates = Array.from(new Set(items.map(i=>i.targetDate).filter(Boolean))).sort();
  return { totalDecisions: withDecision.length, actionPoints: actionItems.length, completed: completed.length,
    pending: pending.length, responsibleMembers, targetDates };
}
function updateDecisionsSummary(){
  const el = document.getElementById('decisionsSummaryBlock'); if(!el) return;
  const s = meetingDecisionsSummary();
  el.innerHTML = `<h4 style="margin-top:0">📋 Decisions &amp; Follow-up Summary (auto)</h4>
    <div class="grid cols4">
      ${stat('Total Decisions', s.totalDecisions)}
      ${stat('Action Points', s.actionPoints)}
      ${stat('Completed', s.completed)}
      ${stat('Pending', s.pending)}
    </div>
    <p class="hint" style="margin-top:6px">Responsible: ${s.responsibleMembers.map(esc).join(', ')||'—'} &nbsp;·&nbsp; Target Date(s): ${s.targetDates.map(fmtDate).join(', ')||'—'}</p>
    <p class="hint">Pending action points are carried forward to the next meeting automatically once this meeting is posted.</p>`;
}
// After a meeting posts, reconciles its agenda items with DB.actionPoints — updates an item that
// was itself a carried-forward follow-up (apId set) in place rather than duplicating it, and
// creates a new action point only for an item that actually carries a decision/owner/date (plain
// discussion items are never turned into action points). Purely a tracking list — no ledger impact.
function reconcileActionPointsFromMeeting(meetingId, minutesArr, meetingDate){
  (minutesArr||[]).forEach(item=>{
    if(item.apId){
      const ap = (DB.actionPoints||[]).find(a=>a.id===item.apId);
      if(ap){
        if(item.status==='Completed'){ ap.status='Completed'; ap.completedDate=meetingDate; ap.completedMeetingId=meetingId; }
        else { if(item.decision) ap.decision=item.decision; if(item.responsible) ap.responsible=item.responsible; if(item.targetDate) ap.targetDate=item.targetDate; ap.status='Open'; }
        return;
      }
    }
    const hasActionContent = (item.decision||'').trim() || (item.responsible||'').trim() || (item.targetDate||'').trim();
    if(!hasActionContent) return;
    DB.actionPoints.push({ id: nextId('AP'), meetingId, topic:item.topic||'', decision:item.decision||'', responsible:item.responsible||'',
      targetDate:item.targetDate||'', status: item.status==='Completed'?'Completed':'Open', createdDate: meetingDate,
      completedDate: item.status==='Completed'?meetingDate:'', completedMeetingId: item.status==='Completed'?meetingId:'' });
  });
}
// Member-wise Review (point 5) — purely a read-only lookup into existing data, computed on demand
// so it never slows down rendering the rest of the wizard. No new ledger postings, ever.
function showMemberReview(mid){
  const el = document.getElementById('memberReviewPanel'); if(!el) return;
  if(!mid){ el.innerHTML=''; return; }
  const m = DB.members.find(x=>x.id===mid); if(!m){ el.innerHTML=''; return; }
  const date = (document.getElementById('meetingDate')||{}).value || todayStr();
  const savBal = memberSavingsBalance(m.id, date);
  const dues = memberDueInfos(m.id, date);
  const loanOS = dues.reduce((s,d)=>s+d.outstanding,0);
  const instDue = dues.reduce((s,d)=>s+d.totalDue,0);
  // Only transactions up to the selected Meeting Date — reviewing a backdated meeting must never
  // show repayment activity that happened later (even if it has since been posted into the books).
  const history = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.memberId===m.id && t.date<=date && (t.type==='Loan Repayment'||t.type==='Interest Received'||t.type==='Loan Foreclosure'))
    .sort((a,b)=>a.date<b.date?1:-1).slice(0,5);
  const pendingIssues = (DB.actionPoints||[]).filter(a=>a.status!=='Completed' && (a.responsible||'').trim().toLowerCase()===m.name.trim().toLowerCase());
  el.innerHTML = `<div class="grid cols4">
      ${stat('Savings Balance', rupee(savBal))}
      ${stat('Loan Outstanding', rupee(loanOS))}
      ${stat('Instalment/Amount Due', rupee(instDue))}
      ${stat('Active Loans', dues.length)}
    </div>
    ${history.length? `<h5 style="margin:8px 0 4px">Recent Repayment History</h5>${tbl(['Date','Type','Amount'], history.map(h=>[fmtDate(h.date), h.type, rightCell(rupee(h.amount))]))}` : '<p class="hint" style="margin-top:6px">No repayment history yet.</p>'}
    ${pendingIssues.length? `<div class="msg amber" style="margin-top:8px"><b>Previous Pending Issues:</b> ${pendingIssues.map(p=>esc(p.topic+(p.decision?(' — '+p.decision):''))).join('; ')}</div>` : ''}`;
}
// Enterprise / Livelihood Review (point 6) — optional, free-text discussion fields only; this app
// has no enterprise/livelihood ledger, so nothing here is computed from existing data — it is kept
// on the meeting record purely for the Minutes/Reports, and never posted as an accounting entry.
let MEETING_ENTERPRISE = {sales:'',purchases:'',expenses:'',profit:'',stock:'',workingCapital:'',problems:'',nextPlan:''};
function updateEnterpriseField(field, val){ MEETING_ENTERPRISE[field]=val; syncEnterpriseJSON(); }
function syncEnterpriseJSON(){ const el=document.getElementById('enterpriseJSON'); if(el) el.value = JSON.stringify(MEETING_ENTERPRISE); }
function meetingWorkflow(){
  if(!activeMembers().length) return `<div class="card"><div class="empty">Add members first before conducting a meeting.</div></div>`;
  const members = activeMembers();
  // Re-uses whichever Meeting Date was last applied (e.g. if the wizard is being re-rendered after
  // a validation error) rather than silently resetting the date field back to today — a Meeting
  // Date must never be silently swapped out from under the user (point 1/8).
  const today = MEETING_LAST_DATE || todayStr();
  const dueList = [];
  members.forEach(m=> memberDueInfos(m.id, today).forEach(d=>{ if(d.totalDue>0.5) dueList.push({m,d}); }));
  const membersWithLoans = members.filter(m=>memberDueInfos(m.id, today).length>0);

  // Smart Agenda / Financial Snapshot / Previous Action Points — computed once per full render of
  // this wizard, from existing data only (see helpers just above). Never asks the user to re-enter
  // a figure already available in the app.
  const snapshot = computeMeetingFinancialSnapshot(today);
  const meetingIssues = computeMeetingIssues(today, snapshot);
  const prevActionPoints = carriedActionPoints();
  MEETING_HOT_TOPICS = new Set(meetingIssues.map(i=>i.cat));
  if(prevActionPoints.length) MEETING_HOT_TOPICS.add('Opening of Meeting');

  let html = `<div class="card" style="padding:10px 14px">
    <div id="meetingStepIndicator" style="font-weight:700;color:var(--navy-2);font-size:13.5px">Step 1 of 6 — ${MEETING_STEP_NAMES[0]}</div>
    <div id="meetingStepDots" style="display:flex;gap:5px;margin-top:6px">${[1,2,3,4,5,6].map(n=>`<div style="flex:1;height:4px;border-radius:2px;background:${n===1?'var(--navy-2)':'#D9E1E8'}"></div>`).join('')}</div>
  </div>`;

  html += `<div class="card" id="financialSnapshotBlock" style="background:#F7F9FA">${renderFinancialSnapshotBlock(snapshot)}</div>
  ${prevActionPoints.length ? `<div class="card">
    <h4 style="margin-top:0">📋 Previous Action Points (carried forward from earlier meetings)</h4>
    ${tbl(['Action / Decision','Responsible','Target Date','Status'], prevActionPoints.map(ap=>[esc(ap.topic+(ap.decision?(' — '+ap.decision):'')), esc(ap.responsible||'—'), ap.targetDate?fmtDate(ap.targetDate):'—', badge(ap.status, ap.status==='Open'?'amber':'grey')]))}
    <p class="hint" style="margin-top:6px">These also appear as editable Follow-up items in Step 2 — update or close them there; anything still open carries forward again automatically.</p>
  </div>` : ''}`;

  html += `<div class="card"><form onsubmit="return postMeeting(event)">

  <!-- STEP 1: Date, Place & Attendance -->
  <div class="mstep" data-step="1">
    <h3>Meeting Date, Place &amp; Attendance</h3>
    <div class="row">
      <div class="field"><label>Meeting Date *</label><input type="date" name="date" id="meetingDate" value="${today}" required onchange="onMeetingDateChange(this.value)"></div>
      <div class="field"><label>Place / Venue</label><input name="place" placeholder="e.g. Community Hall, Sample Village"></div>
      <div class="field"><label>Collect In</label><select name="mode" id="meetingMode" onchange="toggleDepositSection()">${paymentModeOptionsHTML('CASH')}</select></div>
    </div>
    <div id="futureDateWarning" style="display:${today>todayStr()?'':'none'}" class="msg amber">Meeting Date is in the future — it may be used for planning / next-meeting / draft minutes only. Savings, repayments, withdrawals, fines, new loan disbursements, expenses and bank deposits cannot be posted on a future date. / बैठक की तिथि भविष्य की है — इसका उपयोग केवल योजना/अगली बैठक/प्रारूप कार्यवाही के लिए किया जा सकता है। भविष्य की तिथि पर बचत, चुकौती, निकासी, जुर्माना, नया ऋण, व्यय या बैंक जमा दर्ज नहीं किया जा सकता।</div>
    <h3 style="margin-top:14px">Attendance</h3>
    <p class="hint">All members are listed below — mark only who is absent; everyone else stays present.</p>
    <div class="tablewrap"><table><thead><tr><th>Member</th><th>Present</th></tr></thead><tbody>
      ${members.map(m=>`<tr><td>${esc(m.name)}</td><td><input type="checkbox" name="present_${m.id}" id="presentChk_${m.id}" checked style="width:auto" onchange="updateAttendanceSummary()"></td></tr>`).join('')}
    </tbody></table></div>
    <div class="row" style="margin-top:14px"><button type="button" class="btn" onclick="goToMeetingStep(2)">Next: Minutes of Meeting →</button></div>
  </div>

  <!-- STEP 2: Minutes of Meeting -->
  <div class="mstep" data-step="2" style="display:none">
    <h3>Minutes of Meeting</h3>
    <p class="hint">This is the formal proceedings record. Attendance below is filled in automatically by name from Step 1 — it becomes the first line of the Minutes. Below that, a standard general agenda (English/Hindi) is pre-filled as a starting point — edit any item's wording with what was actually discussed/decided, add further items, or remove any you don't need. Use the mic to dictate the discussion/decision, or type it directly.</p>
    <div class="card" id="attendanceSummaryBlock" style="margin-bottom:10px;background:#F7F9FA">${renderAttendanceSummary(members)}</div>
    <textarea id="minutesJSON" name="minutesJSON" style="display:none">${esc(JSON.stringify(MEETING_AGENDA))}</textarea>
    <div id="agendaList">${renderAgendaList()}</div>
    <div class="row" style="margin-top:6px">
      <button type="button" class="btn secondary small" onclick="addAgendaItem()">+ Add Agenda Item</button>
      <button type="button" class="btn secondary small" onclick="resetToStandardAgenda()">↺ Reset to Standard Agenda</button>
      <button type="button" class="btn secondary small" onclick="replayAllMinutes()">🔊 Replay All Minutes</button>
    </div>

    <div class="card" style="margin-top:14px">
      <h4 style="margin-top:0">🔍 Member-wise Review (optional)</h4>
      <p class="hint">Pick a member to see her Savings, Loan Outstanding, Instalment Due, Repayment History and any Previous Pending Issues — all read from existing records, nothing new to enter here.</p>
      <div class="field" style="max-width:320px"><label>Select Member</label><select id="memberReviewSelect" onchange="showMemberReview(this.value)"><option value="">— select —</option>${members.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div>
      <div id="memberReviewPanel" style="margin-top:8px"></div>
    </div>

    <details class="card" style="margin-top:14px">
      <summary style="cursor:pointer;font-weight:600;color:var(--navy-2)">🏭 Enterprise / Livelihood Review (optional)</summary>
      <p class="hint">Not posted to the ledger — this is only a narrative record for the Minutes, since the app does not maintain a separate enterprise/livelihood ledger.</p>
      <textarea id="enterpriseJSON" name="enterpriseJSON" style="display:none">${esc(JSON.stringify(MEETING_ENTERPRISE))}</textarea>
      <div class="row">
        <div class="field"><label>Sales</label><input value="${esc(MEETING_ENTERPRISE.sales||'')}" oninput="updateEnterpriseField('sales',this.value)"></div>
        <div class="field"><label>Purchases</label><input value="${esc(MEETING_ENTERPRISE.purchases||'')}" oninput="updateEnterpriseField('purchases',this.value)"></div>
        <div class="field"><label>Expenses</label><input value="${esc(MEETING_ENTERPRISE.expenses||'')}" oninput="updateEnterpriseField('expenses',this.value)"></div>
        <div class="field"><label>Profit</label><input value="${esc(MEETING_ENTERPRISE.profit||'')}" oninput="updateEnterpriseField('profit',this.value)"></div>
      </div>
      <div class="row">
        <div class="field"><label>Stock</label><input value="${esc(MEETING_ENTERPRISE.stock||'')}" oninput="updateEnterpriseField('stock',this.value)"></div>
        <div class="field"><label>Working-Capital Requirement</label><input value="${esc(MEETING_ENTERPRISE.workingCapital||'')}" oninput="updateEnterpriseField('workingCapital',this.value)"></div>
      </div>
      <div class="field"><label>Business Problems</label><textarea rows="2" oninput="updateEnterpriseField('problems',this.value)">${esc(MEETING_ENTERPRISE.problems||'')}</textarea></div>
      <div class="field"><label>Next-Month Plan</label><textarea rows="2" oninput="updateEnterpriseField('nextPlan',this.value)">${esc(MEETING_ENTERPRISE.nextPlan||'')}</textarea></div>
    </details>

    <div class="row" style="margin-top:14px">
      <button type="button" class="btn secondary" onclick="goToMeetingStep(1)">← Back</button>
      <button type="button" class="btn" onclick="goToMeetingStep(3)">Next: Savings &amp; Fine →</button>
    </div>
  </div>

  <!-- STEP 3: Savings & Fine -->
  <div class="mstep" data-step="3" style="display:none">
    <h3>Members Savings &amp; Fine</h3>
    <div class="helpbox">Enter each member's savings and any fine — this is the only place savings need to be entered; the Members Savings ledger updates automatically. A member who wants to withdraw from her savings this meeting can do so in the same row.</div>
    ${members.map(m=>`<div class="card" style="margin-top:8px;padding:10px 12px">
      <div style="font-weight:600;margin-bottom:6px">${esc(m.name)} <span class="hint" style="font-weight:normal">· Savings Balance as on Meeting Date: <span id="savbal_${m.id}">${rupee(memberSavingsBalance(m.id, today))}</span></span></div>
      <div class="row">
        <div class="field"><label>Savings ₹</label><input type="number" min="0" step="0.01" name="sav_${m.id}" oninput="meetingCalcMemberRow('${m.id}')"></div>
        <div class="field"><label>Fine ₹</label><input type="number" min="0" step="0.01" name="fine_${m.id}" oninput="meetingCalcMemberRow('${m.id}')"></div>
        <div class="field"><label>Withdrawal ₹ (if desired)</label><input type="number" min="0" step="0.01" name="wd_${m.id}" oninput="meetingCalcMemberRow('${m.id}')"></div>
        <div class="field"><label>Member Net Total</label><div class="num" id="mtotal_${m.id}" style="padding-top:8px;font-weight:600">₹0.00</div></div>
      </div>
    </div>`).join('')}
    <p class="hint" style="margin-top:6px">Member Net Total = Savings + Fine + Loan Repayment (Step 4) − Withdrawal. A withdrawal larger than the member's balance (after any deposit entered above) needs the authorised-adjustment checkbox in Step 6, same as an excess loan payment.</p>
    <div class="row" style="margin-top:14px">
      <button type="button" class="btn secondary" onclick="goToMeetingStep(2)">← Back</button>
      <button type="button" class="btn" onclick="goToMeetingStep(4)">Next: Loan Repayment →</button>
    </div>
  </div>

  <!-- STEP 4: Loan Repayment -->
  <div class="mstep" data-step="4" style="display:none">
    <h3>Loan Repayment</h3>
    <div id="meetingDueSummaryBlock">${renderDueSummaryBlock(dueList)}</div>
    <div id="loanRepaymentCardsBlock">${membersWithLoans.length ? membersWithLoans.map(m=>renderLoanRepaymentCard(m, today)).join('') : ''}</div>
    <div class="row" style="margin-top:14px">
      <button type="button" class="btn secondary" onclick="goToMeetingStep(3)">← Back</button>
      <button type="button" class="btn" onclick="goToMeetingStep(5)">Next: Journal / Other Entries →</button>
    </div>
  </div>

  <!-- STEP 5: Journal / Other Entries -->
  <div class="mstep" data-step="5" style="display:none">
    <h3>New Loan Disbursed at this Meeting (optional)</h3>
    <div class="row">
      <div class="field"><label>Member</label><select name="newloan_member"><option value="">— none —</option>${members.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Purpose</label><input name="newloan_purpose" list="newloanPurposeList" placeholder="Pick or type a purpose" autocomplete="off">${loanPurposeDatalistHTML('newloanPurposeList')}</div>
      <div class="field"><label>Principal ₹</label><input type="number" min="0" step="0.01" name="newloan_amount" oninput="meetingCalcGrandTotal()"></div>
      <div class="field"><label>Interest Rate % p.a.</label><input type="number" min="0" step="0.01" name="newloan_rate" value="12"></div>
      <div class="field"><label>Instalments</label><input type="number" min="1" step="1" name="newloan_inst" value="12"></div>
    </div>
    <div class="hint">A member may take a new loan even while an existing loan is still open — each gets its own Loan ID and independent schedule.</div>
    <h3 style="margin-top:16px">Meeting Expenses Approved (optional)</h3>
    <div class="row">
      <div class="field"><label>Category</label><select name="exp_cat">${DB.expenseCategories.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="field"><label>Amount ₹</label><input type="number" min="0" step="0.01" name="exp_amount" oninput="meetingCalcGrandTotal()"></div>
      <div class="field"><label>Narration</label><input name="exp_narration"></div>
      <div class="field"><label>Approved By</label><input name="exp_approvedBy" list="approverList" placeholder="e.g. ${esc(DB.profile.president||'President')}"><datalist id="approverList"><option value="${esc(DB.profile.president||'')}"><option value="${esc(DB.profile.secretary||'')}"><option value="${esc(DB.profile.treasurer||'')}"></datalist></div>
    </div>
    <p class="hint">An expense recorded here must show who in the meeting approved it — this is what "expenses approved" means in the meeting record and appears in Meeting Details.</p>
    <div id="depositSection">
      <h3 style="margin-top:16px">Deposit Meeting Collection into Bank (optional)</h3>
      <p class="hint">Only applies when Collect In is Cash. The deposit is posted together with this meeting — Debit Bank, Credit Cash — as a transfer, never as income or expense.</p>
      <div class="row">
        <div class="field"><label>Deposit Amount ₹</label><input type="number" min="0" step="0.01" name="depositAmount" oninput="meetingCalcGrandTotal()"></div>
        <div class="field"><label>Deposit Date</label><input type="date" name="depositDate" value="${today}"></div>
        <div class="field"><label>Bank Account</label><select name="depositBank">${(DB.profile.banks||[]).length ? DB.profile.banks.map(b=>`<option value="${esc(b.bank+' - '+b.accno)}">${esc(b.bank)} — ${esc(b.accno)}</option>`).join('') : `<option value="">Not specified</option>`}</select></div>
      </div>
      <div class="row">
        <div class="field"><label>Deposit / Reference No.</label><input name="depositRef"></div>
        <div class="field"><label>Remarks</label><input name="depositRemarks"></div>
      </div>
    </div>
    <div class="row" style="margin-top:14px">
      <button type="button" class="btn secondary" onclick="goToMeetingStep(4)">← Back</button>
      <button type="button" class="btn" onclick="goToMeetingStep(6)">Next: Review &amp; Post →</button>
    </div>
  </div>

  <!-- STEP 6: Review & Post -->
  <div class="mstep" data-step="6" style="display:none">
    <h3>Totals &amp; Review</h3>
    <div class="grid cols4">
      <div class="stat"><div class="lbl">Total Savings</div><div class="val" id="meetingTotSav">₹0.00</div></div>
      <div class="stat"><div class="lbl">Total Principal</div><div class="val" id="meetingTotPrin">₹0.00</div></div>
      <div class="stat"><div class="lbl">Total Interest</div><div class="val" id="meetingTotInt">₹0.00</div></div>
      <div class="stat"><div class="lbl">Total Fines</div><div class="val" id="meetingTotFine">₹0.00</div></div>
    </div>
    <div class="grid cols4" style="margin-top:10px">
      <div class="stat"><div class="lbl">Total Savings Withdrawn</div><div class="val" id="meetingTotWd">₹0.00</div></div>
      <div class="stat"><div class="lbl">Present / Saving / Repaying / Multi-Loan</div><div class="val" id="meetingCounts" style="font-size:13px">—</div></div>
      <div class="stat"><div class="lbl">Total Collection</div><div class="val" id="meetingGrandTotal">₹0.00</div></div>
      <div class="stat"><div class="lbl">Net Collection (after new loans, expenses &amp; withdrawals)</div><div class="val" id="meetingNetCollection">₹0.00</div></div>
    </div>
    <div class="row" style="margin-top:10px">
      <div class="field"><label>Actual Cash/Bank Counted (as on Meeting Date) ₹ (optional)</label><input type="number" min="0" step="0.01" name="actualReceived" id="actualReceived" oninput="meetingCalcGrandTotal()"></div>
    </div>
    <div class="hint" id="meetingReconDiff"></div>
    <p class="hint">This counted figure is for reconciliation only — any difference from the entries above is saved with the meeting for follow-up and never automatically creates an accounting entry.</p>
    <div class="field" style="margin-top:10px"><label style="display:flex;align-items:center;gap:6px;font-weight:normal"><input type="checkbox" name="allowExcess" id="allowExcessChk" onchange="toggleAdjustmentReason()" style="width:auto"> Allow a loan's principal or interest payment to exceed the amount due (authorised adjustment)</label></div>
    <div class="field" id="adjustmentReasonField" style="display:none;margin-top:6px"><label>Reason for Authorised Adjustment *</label><input name="adjustmentReason" placeholder="e.g. advance interest paid by member, rounding settlement"></div>
    <div class="card" id="decisionsSummaryBlock" style="margin-top:14px"></div>
    <div class="field" style="margin-top:10px;max-width:260px"><label>Next Meeting Date (optional)</label><input type="date" name="nextMeetingDate"></div>
    <div class="row" style="margin-top:14px">
      <button type="button" class="btn secondary" onclick="goToMeetingStep(5)">← Back</button>
      <button class="btn" type="submit">Review &amp; Post Meeting</button>
      <button class="btn secondary" type="button" onclick="go('meetings')">Cancel</button>
    </div>
  </div>

  </form></div>`;
  return html;
}
// One member's loan-wise repayment card — used only in Step 4, for members who hold at least
// one active loan. Every rupee typed here goes into a specific loan's own Principal/Interest
// field (never a shared member-level box), matching the app's central loan-wise accounting.
function renderLoanRepaymentCard(m, asOfDate){
  const dues = memberDueInfos(m.id, asOfDate);
  if(!dues.length) return '';
  const totalOS = dues.reduce((s,d)=>s+d.outstanding,0);
  const totalDue = dues.reduce((s,d)=>s+d.totalDue,0);
  let html = `<div class="card" id="mcard_${m.id}" style="margin-top:10px;padding:12px 14px">
    <div class="row" style="align-items:center;justify-content:space-between;margin-bottom:6px">
      <div style="font-weight:600;color:var(--text)">${esc(m.name)}</div>
      <span class="hint">Loans: ${dues.length} · O/S ${rupee(totalOS)}${totalDue>0.5?(' · Due '+rupee(totalDue)):''}</span>
    </div>
    <details ${totalDue>0.5?'open':''}>
      <summary style="cursor:pointer;font-weight:600;color:var(--navy-2);font-size:13.5px">Loan-wise Repayment (${dues.length} loan${dues.length>1?'s':''})</summary>
      <div class="row" style="margin-top:8px"><button type="button" class="btn small secondary" onclick="meetingAllocateDue('${m.id}')">Fill Due Amounts</button></div>
      <div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>Loan ID</th><th>Purpose</th><th>Rate %</th><th>Loan O/S</th><th>Current Principal Due</th><th>Current Interest Due</th><th>Arrears Principal</th><th>Arrears Interest</th><th>Total Principal Due</th><th>Total Interest Due</th><th>Total Amount Due</th><th>Principal Paid ₹</th><th>Interest Paid ₹</th><th>Balance</th><th>Close Now?</th></tr></thead><tbody>`;
  dues.forEach(d=>{
    html += `<tr>
      <td>${d.loan.id}</td><td>${esc(d.loan.purpose||'—')}</td><td class="num">${d.loan.interestRate}%</td>
      <td class="num">${rupee(d.outstanding)}</td>
      <td class="num" id="pd_${d.loan.id}">${rupee(d.principalDue)}</td>
      <td class="num" id="id_${d.loan.id}">${rupee(d.interestDue)}</td>
      <td class="num" id="arp_${d.loan.id}">${rupee(d.arrearsPrincipal)}</td>
      <td class="num" id="ari_${d.loan.id}">${rupee(d.arrearsInterest)}</td>
      <td class="num" id="tpd_${d.loan.id}"><b>${rupee(d.totalPrincipalDue)}</b></td>
      <td class="num" id="tid_${d.loan.id}"><b>${rupee(d.totalInterestDue)}</b></td>
      <td class="num" id="tad_${d.loan.id}"><b>${d.totalDue>0.5?rupee(d.totalDue):'—'}</b></td>
      <td><input type="number" min="0" step="0.01" name="rp_${d.loan.id}" id="rp_${d.loan.id}" style="width:80px" oninput="meetingCalcLoanRow('${d.loan.id}','${m.id}')"></td>
      <td><input type="number" min="0" step="0.01" name="ri_${d.loan.id}" id="ri_${d.loan.id}" style="width:80px" oninput="meetingCalcLoanRow('${d.loan.id}','${m.id}')"></td>
      <td class="num" id="loanbal_${d.loan.id}">${d.totalDue>0.5?rupee(d.totalDue):'—'}</td>
      <td><label style="display:flex;align-items:center;gap:4px;font-weight:normal;white-space:nowrap"><input type="checkbox" name="foreclose_${d.loan.id}" id="foreclose_${d.loan.id}" style="width:auto" onchange="meetingToggleForeclose('${d.loan.id}','${m.id}')"> Foreclose</label></td>
    </tr>
    <tr id="forecloseQuoteRow_${d.loan.id}" style="display:none"><td colspan="15" class="hint" id="forecloseQuoteText_${d.loan.id}"></td></tr>`;
  });
  html += `</tbody></table></div>
      <p class="hint" style="margin-top:6px">Tick <b>Foreclose</b> to close a loan today — whether on its scheduled due date or in between instalments. The Principal/Interest boxes are then filled with the full outstanding principal plus interest calculated up to this meeting's date only (never the original full-tenor interest), and the loan is marked Closed once posted.</p>
    </details></div>`;
  return html;
}
// Ticking "Foreclose" fills that loan's own Principal/Interest boxes with a fresh up-to-date
// closure quote and locks them (so nothing stale or manually mistyped can be posted instead —
// postMeeting() recomputes this same quote again at submit time regardless); unticking restores
// the ordinary due-based repayment fields.
function meetingToggleForeclose(loanId, mid){
  const chk = document.getElementById('foreclose_'+loanId);
  const rpEl = document.getElementById('rp_'+loanId), riEl = document.getElementById('ri_'+loanId);
  const quoteRow = document.getElementById('forecloseQuoteRow_'+loanId), quoteText = document.getElementById('forecloseQuoteText_'+loanId);
  if(chk && chk.checked){
    const date = (document.getElementById('meetingDate')||{}).value || todayStr();
    const blocked = foreclosureBlockedReason(loanId, date);
    if(blocked){
      chk.checked = false;
      alert(blocked);
      return;
    }
    const q = computeLoanForeclosure(loanId, date);
    if(rpEl){ rpEl.value = q.principal; rpEl.disabled = true; }
    if(riEl){ riEl.value = q.totalInterest; riEl.disabled = true; }
    if(quoteRow) quoteRow.style.display = '';
    if(quoteText) quoteText.innerHTML = `Foreclosure quote as of ${fmtDate(date)}: Principal ${rupee(q.principal)} + Interest ${rupee(q.totalInterest)} (already-due ${rupee(q.interestAlreadyDue)} + part-period-to-date ${rupee(q.proRatedInterest)}) = <b>${rupee(q.totalAmount)}</b>. This loan will be marked Closed once the meeting is posted.`;
  } else {
    if(rpEl){ rpEl.disabled = false; rpEl.value = ''; }
    if(riEl){ riEl.disabled = false; riEl.value = ''; }
    if(quoteRow) quoteRow.style.display = 'none';
  }
  meetingCalcLoanRow(loanId, mid);
}
// Fills every one of this member's loan rows with that loan's own due principal/interest —
// this is the "Allocate Due Amounts" convenience. Nothing is posted here; the user can still
// edit any figure before Review & Post, and manual entry (leaving this unused) is always the
// default — no repayment is ever assumed or auto-posted against an unspecified loan.
function meetingAllocateDue(mid){
  memberDueInfos(mid, (document.getElementById('meetingDate')||{}).value || todayStr()).forEach(d=>{
    // A loan ticked for Foreclosure already shows its own up-to-date closure quote (the full
    // outstanding balance, not just the current instalment) — leave it exactly as computed by
    // meetingToggleForeclose() rather than overwriting it with the ordinary due amounts here.
    const forecloseChk = document.getElementById('foreclose_'+d.loan.id);
    if(forecloseChk && forecloseChk.checked) return;
    const rpEl = document.querySelector('[name="rp_'+d.loan.id+'"]');
    const riEl = document.querySelector('[name="ri_'+d.loan.id+'"]');
    // Fill the TOTAL unpaid amount (current instalment + arrears), not just the current
    // instalment — otherwise arrears silently never get offered for repayment here.
    if(rpEl) rpEl.value = d.totalPrincipalDue.toFixed(2);
    if(riEl) riEl.value = d.totalInterestDue.toFixed(2);
  });
  meetingCalcMemberRow(mid);
}
function toggleDepositSection(){
  const mode = (document.getElementById('meetingMode')||{}).value;
  const sec = document.getElementById('depositSection');
  if(sec) sec.style.display = mode==='CASH' ? '' : 'none';
}
function toggleAdjustmentReason(){
  const chk = document.getElementById('allowExcessChk');
  const field = document.getElementById('adjustmentReasonField');
  if(field) field.style.display = (chk && chk.checked) ? '' : 'none';
}
// Recomputes every loan's Due columns as on the newly-selected meeting date — without a full
// page re-render, so amounts already typed into the grid are preserved.
function reloadMeetingDueDate(newDate){
  activeMembers().forEach(m=>{
    memberDueInfos(m.id, newDate||todayStr()).forEach(d=>{
      const set = (id,v)=>{ const el=document.getElementById(id); if(el) el.innerHTML=v; };
      set('pd_'+d.loan.id, rupee(d.principalDue));
      set('id_'+d.loan.id, rupee(d.interestDue));
      set('arp_'+d.loan.id, rupee(d.arrearsPrincipal));
      set('ari_'+d.loan.id, rupee(d.arrearsInterest));
      set('tpd_'+d.loan.id, '<b>'+rupee(d.totalPrincipalDue)+'</b>');
      set('tid_'+d.loan.id, '<b>'+rupee(d.totalInterestDue)+'</b>');
      set('tad_'+d.loan.id, '<b>'+(d.totalDue>0.5?rupee(d.totalDue):'—')+'</b>');
      set('loanbal_'+d.loan.id, d.totalDue>0.5?rupee(d.totalDue):'—');
    });
  });
  meetingCalcGrandTotal();
}
function meetingCalcLoanRow(loanId, mid){
  const val = name => parseFloat((document.querySelector('[name="'+name+'_'+loanId+'"]')||{}).value)||0;
  const rp = val('rp'), ri = val('ri');
  const loan = DB.loans.find(l=>l.id===loanId);
  const due = loan ? memberDueInfos(loan.memberId, (document.getElementById('meetingDate')||{}).value || todayStr()).find(d=>d.loan.id===loanId) : null;
  const balCell = document.getElementById('loanbal_'+loanId);
  if(balCell && due){
    const bal = Math.round((due.totalDue - rp - ri)*100)/100;
    balCell.textContent = bal>0.005 ? rupee(bal) : (bal<-0.005 ? (rupee(Math.abs(bal))+' over') : 'Cleared');
  }
  meetingCalcMemberRow(mid);
}
function meetingCalcMemberRow(mid){
  const sav = parseFloat((document.querySelector('[name="sav_'+mid+'"]')||{}).value)||0;
  const fine = parseFloat((document.querySelector('[name="fine_'+mid+'"]')||{}).value)||0;
  const wd = parseFloat((document.querySelector('[name="wd_'+mid+'"]')||{}).value)||0;
  let loanTotal = 0;
  memberDueInfos(mid).forEach(d=>{
    loanTotal += (parseFloat((document.querySelector('[name="rp_'+d.loan.id+'"]')||{}).value)||0);
    loanTotal += (parseFloat((document.querySelector('[name="ri_'+d.loan.id+'"]')||{}).value)||0);
  });
  const total = Math.round((sav+fine+loanTotal-wd)*100)/100;
  const cell = document.getElementById('mtotal_'+mid);
  if(cell) cell.textContent = rupee(total);
  meetingCalcGrandTotal();
}
function meetingCalcGrandTotal(){
  const sum = prefix => { let s=0; document.querySelectorAll('input[name^="'+prefix+'_"]').forEach(el=>s+=parseFloat(el.value)||0); return s; };
  const totSav = sum('sav'), totFine = sum('fine'), totWd = sum('wd');
  let totRp=0, totRi=0;
  DB.loans.forEach(l=>{ totRp += parseFloat((document.querySelector('[name="rp_'+l.id+'"]')||{}).value)||0; totRi += parseFloat((document.querySelector('[name="ri_'+l.id+'"]')||{}).value)||0; });
  const grand = Math.round((totSav+totRp+totRi+totFine)*100)/100;
  const newLoanAmt = parseFloat((document.querySelector('[name="newloan_amount"]')||{}).value)||0;
  const expAmt = parseFloat((document.querySelector('[name="exp_amount"]')||{}).value)||0;
  const depositAmt = parseFloat((document.querySelector('[name="depositAmount"]')||{}).value)||0;
  const netCollection = Math.round((grand - newLoanAmt - expAmt - depositAmt - totWd)*100)/100;
  const setText = (id,v)=>{ const el=document.getElementById(id); if(el) el.textContent = rupee(v); };
  setText('meetingTotSav', totSav); setText('meetingTotPrin', totRp); setText('meetingTotInt', totRi); setText('meetingTotFine', totFine);
  setText('meetingTotWd', totWd);
  setText('meetingGrandTotal', grand); setText('meetingNetCollection', netCollection);
  let present=0, saving=0, repaying=0, multiLoan=0;
  const mcgtDate = (document.getElementById('meetingDate')||{}).value || todayStr();
  activeMembers().forEach(m=>{
    if((document.querySelector('[name="present_'+m.id+'"]')||{}).checked) present++;
    if((parseFloat((document.querySelector('[name="sav_'+m.id+'"]')||{}).value)||0)>0) saving++;
    const loans = DB.loans.filter(l=>l.memberId===m.id && loanRelevantAsOf(l, mcgtDate));
    if(loans.length>1) multiLoan++;
    if(loans.some(l=>(parseFloat((document.querySelector('[name="rp_'+l.id+'"]')||{}).value)||0)>0 || (parseFloat((document.querySelector('[name="ri_'+l.id+'"]')||{}).value)||0)>0)) repaying++;
  });
  const countsEl = document.getElementById('meetingCounts');
  if(countsEl) countsEl.textContent = present+' / '+saving+' / '+repaying+' / '+multiLoan;
  const actualEl = document.getElementById('actualReceived');
  const diffEl = document.getElementById('meetingReconDiff');
  if(actualEl && diffEl){
    if(actualEl.value!==''){
      const actual = parseFloat(actualEl.value)||0;
      const diff = Math.round((actual-grand)*100)/100;
      diffEl.textContent = diff===0 ? 'Matches the amount entered above.' : ('Difference from entries: '+rupee(Math.abs(diff))+(diff>0?' more counted than entered':' less counted than entered'));
      diffEl.style.color = diff===0 ? 'var(--green)' : 'var(--red)';
    } else { diffEl.textContent=''; }
  }
  return grand;
}
// Meeting posting is a two-pass, all-or-nothing process:
// PASS 1 (here): read and validate every field — every loan gets its own explicit Principal
//   Paid/Interest Paid, so a repayment is never posted against an unspecified or guessed loan.
//   Nothing is posted yet, so a mistake found on loan 8 never leaves loans 1–7 already posted.
// PASS 2 (confirmPostMeeting, after the user reviews the summary): only then are transactions
//   actually created, in one go.
let PENDING_MEETING_PLAN = null;
// Holds a Journal Voucher's data while the user is being asked to confirm a possible duplicate
// (see saveManualTxn/showJVDuplicateConfirm/confirmJVDuplicate below) — null the rest of the time.
let PENDING_JV_DATA = null;
// Step-wizard state for the meeting entry form. Kept as plain module variables (not DOM
// state) because the wizard is one continuous <form> with CSS-toggled sections — no step
// change ever calls the global render(), so every field the user has already typed stays
// exactly where it is when moving between steps, same as the app's existing live-total
// calculations already rely on.
let MEETING_STEP = 1;
// A standard, general-purpose SHG meeting agenda — bilingual (English / Hindi together in each
// line) — used to PRE-FILL the Minutes of Meeting step for every new meeting, so the Secretary
// edits/amends real decisions onto a ready-made skeleton instead of typing from a blank page.
// Structure follows the general practice an SHG meeting agenda normally covers — Savings → Loans
// → Repayment → Accounts → Business/Livelihood → Schemes → Problems → Decisions → Action Plan —
// as supplied for this app; it is a practical starting point, not an official NRLM-prescribed
// format. The Attendance line itself is NOT included here — it is always auto-generated and
// prepended fresh by confirmPostMeeting() from the actual present/absent list, so including it
// here would create a duplicate; "Opening of Meeting" below covers the rest of a normal opening
// (confirming previous minutes, action points) without repeating the headcount. Every item stays
// fully editable: the user can change the wording, add further items (+Add Agenda Item), or
// remove any item they don't need (Remove) — this draft is always there as a convenience, never
// mandatory.
const STANDARD_MEETING_AGENDA = [
  {topic:'Opening of Meeting / बैठक का प्रारंभ',
   discussion:'Welcome members; confirm the previous meeting\'s minutes; review action points from the previous meeting. / सदस्यों का स्वागत करें; पिछली बैठक की कार्यवाही की पुष्टि करें; पिछली बैठक के कार्य बिंदुओं की समीक्षा करें।'},
  {topic:'Savings / बचत',
   discussion:'Monthly savings collected from each member; note members who have not deposited savings; confirm total savings and update the savings register. / प्रत्येक सदस्य से एकत्रित मासिक बचत; जिन सदस्यों ने बचत जमा नहीं की है उन्हें नोट करें; कुल बचत की पुष्टि करें एवं बचत रजिस्टर को अद्यतन करें।'},
  {topic:'Loan Matters / ऋण संबंधी विषय',
   discussion:'New loan requests, their purpose, amount and repayment terms; review of existing loans and outstanding amounts; instalments and interest received; delayed/non-repayment cases. / नए ऋण आवेदन, उनका उद्देश्य, राशि एवं चुकौती शर्तें; मौजूदा ऋणों एवं बकाया राशि की समीक्षा; प्राप्त किस्तें एवं ब्याज; विलंबित/अदत्त भुगतान के मामले।'},
  {topic:'SHG Accounts & Cash Position / समूह खाता एवं नकदी स्थिति',
   discussion:'Cash in hand and bank balance; receipts and payments during the month; verification of cash and bank records; updating of books/registers. / नकद एवं बैंक शेष; माह के दौरान प्राप्तियां एवं भुगतान; नकद एवं बैंक अभिलेखों का सत्यापन; बहियों/रजिस्टरों का अद्यतन।'},
  {topic:'Livelihood & Enterprise Activities / आजीविका एवं व्यवसाय गतिविधियां',
   discussion:'Progress of members\' businesses/activities; sales, purchases, expenses and profit; problems faced by members; new business opportunities. / सदस्यों के व्यवसाय/गतिविधियों की प्रगति; बिक्री, खरीद, व्यय एवं लाभ; सदस्यों की समस्याएं; नए व्यावसायिक अवसर।'},
  {topic:'Bank & Government Schemes / बैंक एवं सरकारी योजनाएं',
   discussion:'Bank linkage/credit requirements; CIF/other available funds; insurance, pension and other financial services; government schemes and benefits available to members. / बैंक लिंकेज/ऋण आवश्यकताएं; सीआईएफ/अन्य उपलब्ध निधियां; बीमा, पेंशन एवं अन्य वित्तीय सेवाएं; सदस्यों के लिए उपलब्ध सरकारी योजनाएं एवं लाभ।'},
  {topic:'Training & Capacity Building / प्रशिक्षण एवं क्षमता निर्माण',
   discussion:'Financial literacy; bookkeeping and digital transactions; business/enterprise skills; any upcoming training programmes. / वित्तीय साक्षरता; लेखा-जोखा एवं डिजिटल लेनदेन; व्यवसाय/उद्यम कौशल; आगामी प्रशिक्षण कार्यक्रम, यदि कोई हो।'},
  {topic:'Problems & Suggestions / समस्याएं एवं सुझाव',
   discussion:'Problems faced by individual members; issues relating to bank, LokOS, documents, loans, etc.; collective solutions and responsibilities. / व्यक्तिगत सदस्यों की समस्याएं; बैंक, लोकओएस, दस्तावेज़, ऋण आदि से संबंधित मुद्दे; सामूहिक समाधान एवं जिम्मेदारियां।'},
  {topic:'Future Action Plan / भावी कार्य योजना',
   discussion:'Activities to be completed before the next meeting; responsibility assigned to members; target dates. / अगली बैठक से पहले पूर्ण की जाने वाली गतिविधियां; सदस्यों को सौंपी गई जिम्मेदारियां; लक्ष्य तिथियां।'},
  {topic:'Any Other Matter / अन्य विषय',
   discussion:'Matters raised with the permission of the Chairperson. / अध्यक्ष की अनुमति से उठाए गए विषय।'},
  {topic:'Closing / समापन',
   discussion:'Summary of decisions taken; confirmation of next meeting date; signature/thumb impression of members as required. / लिए गए निर्णयों का सारांश; अगली बैठक की तिथि की पुष्टि; आवश्यकतानुसार सदस्यों के हस्ताक्षर/अंगूठा निशानी।'}
];
function freshMeetingAgenda(){ return JSON.parse(JSON.stringify(STANDARD_MEETING_AGENDA)); }
let MEETING_AGENDA = [{topic:'', discussion:''}];
const MEETING_STEP_NAMES = ['Date, Place & Attendance','Minutes of Meeting','Members Savings & Fine','Loan Repayment','Journal / Other Entries','Review & Post'];
function startNewMeeting(){ MEETING_STEP=1; MEETING_LAST_DATE=todayStr(); MEETING_AGENDA=buildAgendaWithFollowups(); MEETING_ENTERPRISE={sales:'',purchases:'',expenses:'',profit:'',stock:'',workingCapital:'',problems:'',nextPlan:''}; go('meetingnew'); }
function goToMeetingStep(n){
  if(n<1) n=1; if(n>6) n=6;
  MEETING_STEP = n;
  document.querySelectorAll('.mstep').forEach(el=>{ el.style.display = (parseInt(el.getAttribute('data-step'))===n) ? '' : 'none'; });
  const ind = document.getElementById('meetingStepIndicator'); if(ind) ind.textContent = 'Step '+n+' of 6 — '+MEETING_STEP_NAMES[n-1];
  const prog = document.getElementById('meetingStepDots');
  if(prog) Array.from(prog.children).forEach((d,i)=>{ d.style.background = (i+1===n) ? 'var(--navy-2)' : (i+1<n ? 'var(--green)' : '#D9E1E8'); });
  if(n===2) updateAttendanceSummary();
  if(n===6) updateDecisionsSummary();
  window.scrollTo(0,0);
}
// Reads the live state of the Step-1 Present checkboxes and produces a by-name Present/Absent
// line. This is shown at the top of Step 2 (Minutes) and — via postMeeting()'s own identical
// computation from presentIds/absentIds — is saved as the first entry of the meeting's actual
// Minutes/proceedings record, so attendance-by-name is never re-typed by the user.
function renderAttendanceSummary(members){
  const present=[], absent=[];
  members.forEach(m=>{
    const chk = document.getElementById('presentChk_'+m.id);
    const isPresent = chk ? chk.checked : true;
    (isPresent?present:absent).push(m.name);
  });
  return `<div style="font-size:13px"><b>Members Present (${present.length}):</b> ${present.map(esc).join(', ')||'—'}</div>
    <div style="font-size:13px;margin-top:4px"><b>Members Absent (${absent.length}):</b> ${absent.map(esc).join(', ')||'—'}</div>`;
}
function updateAttendanceSummary(){
  const el = document.getElementById('attendanceSummaryBlock'); if(!el) return;
  el.innerHTML = renderAttendanceSummary(activeMembers());
}
/* ---------------- Minutes of Meeting (agenda-wise), with optional voice input/playback ----------------
   Voice is used ONLY for the qualitative minutes text, never for financial amounts — every
   rupee figure in this app must still be typed, so a mis-heard word can never silently change
   a posted amount. Uses the browser's own Web Speech API; where a device/browser doesn't
   support it, the mic/replay buttons say so plainly instead of failing silently. */
function speechSupported(){ return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
function speechLang(){ const l=DB.settings.language; return l==='hi' ? 'hi-IN' : (l==='pa' ? 'pa-IN' : 'en-IN'); }
function renderAgendaList(){
  return MEETING_AGENDA.map((item,i)=>{
    const engTopic = (item.topic||'').split(' / ')[0].trim();
    const isHot = MEETING_HOT_TOPICS && MEETING_HOT_TOPICS.has(engTopic);
    const flagged = isHot || item.suggested;
    return `
    <div class="card" style="margin-bottom:8px;padding:10px 12px${flagged?';border:1.5px solid var(--amber,#C78A1E)':''}" id="agendaItem_${i}">
      <div class="row" style="align-items:center">
        ${flagged?badge(item.suggested?'Suggested — Needs Attention':'Relevant to current data','amber'):''}
        ${item.apId?badge('Follow-up','grey'):''}
      </div>
      <div class="row">
        <div class="field" style="flex:3"><label>Agenda Item ${i+1}</label><input value="${esc(item.topic)}" oninput="updateAgendaField(${i},'topic',this.value)" placeholder="e.g. Review of loan repayments"></div>
        ${MEETING_AGENDA.length>1?`<button type="button" class="btn small danger" style="align-self:flex-end;height:38px" onclick="removeAgendaItem(${i})">Remove</button>`:''}
      </div>
      <label style="margin-top:6px">Discussion</label>
      <div class="row" style="align-items:flex-start;gap:6px">
        <textarea rows="2" style="flex:1" oninput="updateAgendaField(${i},'discussion',this.value)" placeholder="Type, or use the mic to dictate">${esc(item.discussion)}</textarea>
        <div style="display:flex;flex-direction:column;gap:4px">
          <button type="button" class="btn small secondary" onclick="startAgendaVoiceInput(${i})" title="Record via voice">🎤</button>
          <button type="button" class="btn small secondary" onclick="replayAgendaText(${i})" title="Play back">🔊</button>
        </div>
      </div>
      <div class="row" style="margin-top:6px">
        <div class="field"><label>Decision Taken</label><input value="${esc(item.decision||'')}" oninput="updateAgendaField(${i},'decision',this.value)" placeholder="What was decided"></div>
        <div class="field"><label>Responsible Person</label><input value="${esc(item.responsible||'')}" oninput="updateAgendaField(${i},'responsible',this.value)" placeholder="Member/office-bearer name"></div>
        <div class="field"><label>Target Date</label><input type="date" value="${esc(item.targetDate||'')}" oninput="updateAgendaField(${i},'targetDate',this.value)"></div>
        <div class="field"><label>Status</label><select onchange="updateAgendaField(${i},'status',this.value)">
          <option value="" ${!item.status?'selected':''}>— (discussion only)</option>
          <option value="Open" ${item.status==='Open'?'selected':''}>Open</option>
          <option value="In Progress" ${item.status==='In Progress'?'selected':''}>In Progress</option>
          <option value="Completed" ${item.status==='Completed'?'selected':''}>Completed</option>
        </select></div>
      </div>
    </div>`;}).join('') + (speechSupported()?'':'<p class="hint">Voice input isn\'t supported on this browser/device — minutes can still be typed normally.</p>');
}
function refreshAgendaUI(){ const el=document.getElementById('agendaList'); if(el) el.innerHTML = renderAgendaList(); syncMinutesJSON(); }
function addAgendaItem(){ MEETING_AGENDA.push({topic:'', discussion:'', decision:'', responsible:'', targetDate:'', status:''}); refreshAgendaUI(); }
// Lets the Secretary start over from the standard bilingual agenda if the list was cleared or
// edited into a mess — a confirm() guards it since it discards whatever is currently typed.
function resetToStandardAgenda(){
  if(!confirm('Replace the current agenda items with the standard agenda? Anything typed in the current items will be lost (Attendance is unaffected — it is always regenerated separately).')) return;
  MEETING_AGENDA = freshMeetingAgenda().map(it=>Object.assign({decision:'', responsible:'', targetDate:'', status:''}, it));
  refreshAgendaUI();
}
function removeAgendaItem(i){ if(MEETING_AGENDA.length<=1) return; MEETING_AGENDA.splice(i,1); refreshAgendaUI(); }
function updateAgendaField(i,field,val){ if(MEETING_AGENDA[i]) MEETING_AGENDA[i][field]=val; syncMinutesJSON(); }
function syncMinutesJSON(){ const el=document.getElementById('minutesJSON'); if(el) el.value = JSON.stringify(MEETING_AGENDA); }
function startAgendaVoiceInput(i){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ alert('Voice input is not supported on this browser/device — please type the minutes instead.'); return; }
  try{
    const rec = new SR();
    rec.lang = speechLang(); rec.interimResults = false; rec.maxAlternatives = 1;
    rec.onresult = (e)=>{
      const text = e.results[0][0].transcript;
      const card = document.getElementById('agendaItem_'+i);
      const ta = card ? card.querySelector('textarea') : null;
      if(ta){ ta.value = (ta.value ? ta.value+' ' : '') + text; updateAgendaField(i,'discussion',ta.value); }
    };
    rec.onerror = ()=>{ /* user cancelled or mic denied — no crash, just no text added */ };
    rec.start();
  }catch(e){ alert('Could not start voice input: '+e.message); }
}
function replayAgendaText(i){
  if(!window.speechSynthesis){ alert('Voice playback is not supported on this browser/device.'); return; }
  const item = MEETING_AGENDA[i]; if(!item) return;
  const text = (item.topic?item.topic+'. ':'')+(item.discussion||'');
  if(!text.trim()){ alert('Nothing recorded yet for this agenda item.'); return; }
  const mu = makeUtterance(text, curLang()); const utter = mu ? mu.u : new SpeechSynthesisUtterance(text); if(!mu) utter.lang = speechLang();
  speechSynthesis.cancel(); speechSynthesis.speak(utter);
}
function replayAllMinutes(){
  if(!window.speechSynthesis){ alert('Voice playback is not supported on this browser/device.'); return; }
  const text = MEETING_AGENDA.map((item,i)=>('Agenda '+(i+1)+': '+(item.topic||'')+'. '+(item.discussion||''))).join(' ');
  if(!text.trim()){ alert('No minutes recorded yet.'); return; }
  const mu = makeUtterance(text, curLang()); const utter = mu ? mu.u : new SpeechSynthesisUtterance(text); if(!mu) utter.lang = speechLang();
  speechSynthesis.cancel(); speechSynthesis.speak(utter);
}
// Consolidated duplicate-posting check for the whole meeting being validated (point 14): same
// Meeting Date + same member/loan + same amount + same transaction type as something already
// posted (un-reversed), across every kind of entry the Meeting module can create — not just loan
// principal repayments. Returns an array of plain-language warning strings; it never blocks
// posting by itself (a genuine second transaction on the same day is a real, legitimate case), but
// every warning is shown to the Secretary on the Review & Post screen and must be explicitly
// confirmed before anything is posted — see confirmPostMeeting()'s DUPLICATE_CONFIRMED audit entry.
function detectMeetingDuplicates(date, memberEntries, newLoan, expense){
  const warnings = [];
  if(DB.meetings.some(mt=>mt.date===date)){
    warnings.push('A meeting is already posted for '+fmtDate(date)+'. Posting another meeting on the same date may be intentional (e.g. a correction/supplementary meeting) — please confirm this is not a duplicate.');
  }
  const amtMatches = (t, amount) => Math.abs(t.amount-amount)<0.005;
  memberEntries.forEach(r=>{
    if(r.sav>0 && DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.memberId===r.m.id && t.date===date && t.type==='Savings' && amtMatches(t,r.sav)))
      warnings.push(r.m.name+': a Savings entry of '+rupee(r.sav)+' on '+fmtDate(date)+' already exists.');
    if(r.fine>0 && DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.memberId===r.m.id && t.date===date && t.type==='Fine' && amtMatches(t,r.fine)))
      warnings.push(r.m.name+': a Fine entry of '+rupee(r.fine)+' on '+fmtDate(date)+' already exists.');
    if(r.wd>0 && DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.memberId===r.m.id && t.date===date && t.type==='Savings Withdrawal' && amtMatches(t,r.wd)))
      warnings.push(r.m.name+': a Savings Withdrawal of '+rupee(r.wd)+' on '+fmtDate(date)+' already exists.');
    r.loanRows.forEach(lr=>{
      if(lr.rp>0 && DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.loanId===lr.loan.id && t.date===date && t.credit==='MEMBER_LOANS' && amtMatches(t,lr.rp)))
        warnings.push(r.m.name+' — loan '+lr.loan.id+': a principal repayment of '+rupee(lr.rp)+' on '+fmtDate(date)+' already exists.');
      if(lr.ri>0 && DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.loanId===lr.loan.id && t.date===date && t.credit==='INTEREST_INCOME' && amtMatches(t,lr.ri)))
        warnings.push(r.m.name+' — loan '+lr.loan.id+': an interest payment of '+rupee(lr.ri)+' on '+fmtDate(date)+' already exists.');
    });
  });
  if(newLoan && DB.loans.some(l=>l.memberId===newLoan.memberId && l.disbursementDate===date && Math.abs(l.principal-newLoan.amount)<0.005))
    warnings.push(memberName(newLoan.memberId)+': a new loan of '+rupee(newLoan.amount)+' disbursed on '+fmtDate(date)+' already exists.');
  if(expense && DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.date===date && t.debit==='EXP_'+expense.cat && Math.abs(t.amount-expense.amount)<0.005))
    warnings.push('An expense of '+rupee(expense.amount)+' in category '+expense.cat+' on '+fmtDate(date)+' already exists.');
  return warnings;
}
function postMeeting(ev){
  ev.preventDefault();
  const f = new FormData(ev.target);
  const date = f.get('date');
  const place = (f.get('place')||'').trim();
  const modeParsed = parseFundMode(f.get('mode'));
  const mode = modeParsed.code, modeBankLoanId = modeParsed.bankLoanId;
  const allowExcess = !!f.get('allowExcess');
  const adjustmentReason = (f.get('adjustmentReason')||'').trim();
  let minutes = [];
  try{ minutes = JSON.parse(f.get('minutesJSON')||'[]').filter(a=>(a.topic||'').trim()||(a.discussion||'').trim()||(a.decision||'').trim()||(a.responsible||'').trim()||(a.targetDate||'').trim()); }catch(e){ minutes = []; }
  let enterprise = null;
  try{
    const rawEnt = JSON.parse(f.get('enterpriseJSON')||'{}');
    if(Object.values(rawEnt).some(v=>(v||'').toString().trim())) enterprise = rawEnt;
  }catch(e){ enterprise = null; }
  const nextMeetingDate = f.get('nextMeetingDate')||'';
  if(!date){ flash('error','Meeting date is required.'); render(); return false; }
  if(isPeriodClosed(date)){ flash('error','That period is closed. Reopen it in Settings first.'); render(); return false; }
  const members = activeMembers();
  try{
    // Chronology: a Next Meeting Date, if given, should always be after this meeting's own date —
    // never on/before it (point 37).
    if(nextMeetingDate && nextMeetingDate<=date) throw new Error('Next Meeting Date must be after the Meeting Date. / अगली बैठक की तिथि इस बैठक की तिथि के बाद होनी चाहिए।');
    const memberEntries = [];
    let present=0; const presentIds=[], absentIds=[];
    let dupWarnings = [];
    let anyOverrideUsed = false;
    members.forEach(m=>{
      const isPresent = !!f.get('present_'+m.id);
      if(isPresent){ present++; presentIds.push(m.id); } else { absentIds.push(m.id); }
      const sav = parseFloat(f.get('sav_'+m.id))||0;
      const fine = parseFloat(f.get('fine_'+m.id))||0;
      const wd = parseFloat(f.get('wd_'+m.id))||0;
      if(sav<0||fine<0||wd<0) throw new Error('Negative amounts are not allowed ('+m.name+'). Enter zero or a positive amount.');
      let wdOverride = false;
      if(wd>0){
        // Withdrawal is checked against the member's balance AS OF THE MEETING DATE, AFTER this
        // same meeting's own deposit is credited (sav) — never today's current balance, which for
        // a backdated meeting could already include later deposits that had not happened yet as of
        // this meeting (point 5/6). A member depositing and withdrawing in the same meeting is a
        // normal pattern, not an excess.
        const balanceAfterDeposit = Math.round((memberSavingsBalance(m.id, date)+sav)*100)/100;
        if(wd > balanceAfterDeposit+0.5){
          if(!allowExcess) throw new Error('Savings withdrawal for '+m.name+' ('+rupee(wd)+') exceeds her savings balance as on the Meeting Date ('+rupee(balanceAfterDeposit)+' after this meeting\'s own deposit). Reduce the amount, or tick the authorised-adjustment checkbox.');
          wdOverride = true; anyOverrideUsed = true;
        }
      }
      // Ledger-true relevance as of the Meeting Date — never the loan's CURRENT status alone, so a
      // loan that was still active on this (possibly backdated) date is always offered here even if
      // it has since been closed, and a loan not yet disbursed as of this date never is (point 2/7).
      const loans = DB.loans.filter(l=>l.memberId===m.id && loanRelevantAsOf(l, date));
      const loanRows = [];
      loans.forEach(loan=>{
        const foreclose = !!f.get('foreclose_'+loan.id);
        let rp, ri;
        if(foreclose){
          // A backdated foreclosure that would conflict with transactions already posted after
          // this date is blocked outright rather than silently producing an inconsistent record
          // (point 4) — meetingToggleForeclose() already prevents ticking the box in this case, but
          // this is re-checked here too since a stale form could in principle still submit one.
          const blocked = foreclosureBlockedReason(loan.id, date);
          if(blocked) throw new Error('Cannot foreclose loan '+loan.id+' ('+m.name+'): '+blocked);
          // Foreclosure ALWAYS uses a freshly computed, up-to-date (as of the Meeting Date) quote —
          // never whatever is sitting in the Principal/Interest boxes — so a stale auto-fill (e.g.
          // the meeting date was changed after the boxes were filled) can never close a loan for
          // the wrong amount. It also deliberately bypasses the normal "exceeds amount due" excess
          // checks below: closing out the FULL outstanding balance plus its up-to-date interest is
          // the whole point of a foreclosure, not an excess needing authorised-adjustment.
          const q = computeLoanForeclosure(loan.id, date);
          rp = q.principal; ri = q.totalInterest;
          if(rp<=0 && ri<=0) return;
          loanRows.push({loan, rp, ri, override:false, foreclose:true, quote:q});
          return;
        }
        rp = parseFloat(f.get('rp_'+loan.id))||0;
        ri = parseFloat(f.get('ri_'+loan.id))||0;
        if(rp<0||ri<0) throw new Error('Negative amounts are not allowed on loan '+loan.id+' ('+m.name+').');
        if(rp===0 && ri===0) return;
        const due = memberDueInfos(m.id, date).find(d=>d.loan.id===loan.id);
        // Outstanding AS OF the Meeting Date — never today's live outstanding, which for a
        // backdated meeting could already reflect repayments that had not happened yet (point 2).
        const outstanding = loanOutstandingAsOf(loan.id, date);
        let override = false;
        if(rp > outstanding+0.5){
          if(!allowExcess) throw new Error('Principal repayment for '+m.name+' on loan '+loan.id+' ('+rupee(rp)+') exceeds that loan\'s outstanding balance ('+rupee(outstanding)+'). Reduce the amount, or tick the authorised-adjustment checkbox.');
          override = true;
        }
        // Interest is checked against that loan's total interest due (current + interest
        // arrears) — never against the combined principal+interest arrears figure, so this
        // threshold can't be silently inflated by unrelated principal arrears.
        const interestCeiling = due ? due.totalInterestDue : 0;
        // Deliberately does NOT require interestCeiling>0 — a loan with ZERO interest currently
        // due (e.g. fully prepaid, or between instalments) must still treat ANY positive interest
        // payment as excess needing the same authorised-adjustment + reason + audit trail, rather
        // than silently accepting it just because the ceiling itself happens to be zero.
        if(due && ri > interestCeiling+0.5){
          if(!allowExcess) throw new Error('Interest payment for '+m.name+' on loan '+loan.id+' ('+rupee(ri)+') exceeds the interest currently due on that loan ('+rupee(interestCeiling)+'). Reduce the amount, or tick the authorised-adjustment checkbox.');
          override = true;
        }
        if(override) anyOverrideUsed = true;
        loanRows.push({loan, rp, ri, override});
      });
      if(sav>0||fine>0||wd>0||loanRows.length) memberEntries.push({m, sav, fine, wd, wdOverride, loanRows});
    });
    // Attendance-by-name is generated automatically from presentIds/absentIds (never re-typed)
    // and recorded as the first line of the Minutes/proceedings, ahead of any agenda items.
    const attendanceNote = 'Present ('+presentIds.length+'): '+(presentIds.map(memberName).join(', ')||'—')+'. Absent ('+absentIds.length+'): '+(absentIds.map(memberName).join(', ')||'—')+'.';
    minutes = [{topic:'Attendance', discussion: attendanceNote}, ...minutes];
    if(anyOverrideUsed && !adjustmentReason){
      throw new Error('At least one loan repayment or savings withdrawal exceeds the amount normally allowed and the authorised-adjustment box is ticked, but no reason was entered. A reason is required for every authorised adjustment so it stays traceable in the audit trail and reports.');
    }

    let newLoan = null;
    const nlMember = f.get('newloan_member');
    if(nlMember){
      const amt = parseFloat(f.get('newloan_amount'))||0;
      if(amt>0){
        if(amt<0) throw new Error('New loan amount cannot be negative.');
        newLoan = { memberId:nlMember, purpose:f.get('newloan_purpose')||'', amount:amt,
          rate: parseFloat(f.get('newloan_rate'))||0, inst: parseInt(f.get('newloan_inst'))||12 };
      }
    }
    let expense = null;
    const expAmt = parseFloat(f.get('exp_amount'))||0;
    if(expAmt>0){
      if(expAmt<0) throw new Error('Expense amount cannot be negative.');
      const approvedBy = (f.get('exp_approvedBy')||'').trim();
      if(!approvedBy) throw new Error('Meeting expenses must record who approved them (e.g. President/Secretary) before posting.');
      expense = { cat:f.get('exp_cat'), amount:expAmt, narration:f.get('exp_narration')||f.get('exp_cat'), approvedBy };
    }

    const totals = {
      savings: Math.round(memberEntries.reduce((s,r)=>s+r.sav,0)*100)/100,
      principal: Math.round(memberEntries.reduce((s,r)=>s+r.loanRows.reduce((s2,lr)=>s2+lr.rp,0),0)*100)/100,
      interest: Math.round(memberEntries.reduce((s,r)=>s+r.loanRows.reduce((s2,lr)=>s2+lr.ri,0),0)*100)/100,
      fines: Math.round(memberEntries.reduce((s,r)=>s+r.fine,0)*100)/100,
      withdrawals: Math.round(memberEntries.reduce((s,r)=>s+(r.wd||0),0)*100)/100,
      newLoans: newLoan ? newLoan.amount : 0,
      expenses: expense ? expense.amount : 0
    };
    const totalCollection = Math.round((totals.savings+totals.principal+totals.interest+totals.fines)*100)/100;
    const netCash = mode==='CASH' ? Math.round((totalCollection - totals.newLoans - totals.expenses - totals.withdrawals)*100)/100 : 0;

    let deposit = null;
    const depositAmount = parseFloat(f.get('depositAmount'))||0;
    if(depositAmount>0){
      if(mode!=='CASH') throw new Error('A bank deposit only applies when this meeting\'s collection mode is Cash.');
      const depositDateVal = f.get('depositDate')||date;
      if(depositDateVal < date) throw new Error('Deposit Date cannot be before the Meeting Date — the cash being deposited is collected at this meeting.');
      if(depositDateVal > todayStr()) throw new Error('Deposit Date cannot be in the future.');
      // Available-cash check uses cash AS OF THE MEETING DATE from the ledger, plus this meeting's
      // own net cash movement — never today's live cash balance, which for a backdated meeting may
      // already include later movements that had not happened yet as of this date (point 18).
      const availableCash = Math.round((accountBalance('CASH',{upToDate:date})+netCash)*100)/100;
      if(depositAmount > availableCash+0.5) throw new Error('Deposit amount ('+rupee(depositAmount)+') exceeds cash available as on the Meeting Date after this meeting ('+rupee(availableCash)+').');
      deposit = { amount:depositAmount, date: depositDateVal, bankAccount: f.get('depositBank')||'', ref: f.get('depositRef')||'', remarks: f.get('depositRemarks')||'' };
    }

    // Future Meeting Dates may be used for planning/next-meeting/draft minutes only — no actual
    // financial posting is ever allowed against a future date (point 13).
    if(date > todayStr()){
      const anyFinancial = totals.savings>0.005||totals.principal>0.005||totals.interest>0.005||totals.fines>0.005||totals.withdrawals>0.005||totals.newLoans>0.005||totals.expenses>0.005||(deposit&&deposit.amount>0.005);
      if(anyFinancial) throw new Error('Meeting Date is in the future ('+fmtDate(date)+'). Future-dated financial postings (savings, repayments, withdrawals, fines, new loans, expenses, bank deposits) are not allowed — set the Meeting Date to today or earlier to post these, or remove all financial entries to save this as a planning/draft meeting. / बैठक की तिथि भविष्य की है — भविष्य की तिथि पर वित्तीय प्रविष्टियाँ दर्ज नहीं की जा सकतीं।');
    }

    // Consolidated duplicate-posting check, across every kind of entry this meeting would create —
    // shown to the user in the review screen; posting is still allowed (it may be a genuine second
    // transaction) but only after the Secretary explicitly confirms via Confirm & Post, and that
    // confirmation is itself recorded in the audit trail by confirmPostMeeting() (point 14).
    dupWarnings = detectMeetingDuplicates(date, memberEntries, newLoan, expense);

    const actualRaw = f.get('actualReceived');
    const actualReceived = (actualRaw!=null && actualRaw!=='') ? parseFloat(actualRaw) : null;
    const reconDiff = actualReceived!=null ? Math.round((actualReceived-totalCollection)*100)/100 : null;

    const savingCount = memberEntries.filter(r=>r.sav>0).length;
    const repayingCount = memberEntries.filter(r=>r.loanRows.length>0).length;
    const multiLoanRepayCount = memberEntries.filter(r=>r.loanRows.length>1).length;

    PENDING_MEETING_PLAN = { date, place, mode, modeBankLoanId, allowExcess, adjustmentReason, anyOverrideUsed, memberEntries, newLoan, expense, deposit, actualReceived, reconDiff, dupWarnings, minutes, enterprise, nextMeetingDate,
      totals, totalCollection, netCash, present, totalMembers:members.length, presentIds, absentIds,
      savingCount, repayingCount, multiLoanRepayCount,
      dueCount: (()=>{ let c=0; members.forEach(m=>memberDueInfos(m.id,date).forEach(d=>{ if(d.totalDue>0.5) c++; })); return c; })() };
    showMeetingConfirmation();
  }catch(e){
    flash('error', e.message);
    render();
  }
  return false;
}
function showMeetingConfirmation(){
  const p = PENDING_MEETING_PLAN; if(!p) return;
  const memberRows = p.memberEntries.map(r=>{
    const loanTotal = r.loanRows.reduce((s,lr)=>s+lr.rp+lr.ri,0);
    const net = r.sav+loanTotal+r.fine-(r.wd||0);
    return [esc(r.m.name), rightCell(rupee(r.sav)), rightCell(rupee(loanTotal)), rightCell(rupee(r.fine)), rightCell(r.wd?rupee(r.wd):'—'), rightCell('<b>'+rupee(net)+'</b>')];
  });
  const loanRows = [];
  p.memberEntries.forEach(r=> r.loanRows.forEach(lr=>{ if(lr.rp>0||lr.ri>0) loanRows.push([esc(r.m.name), lr.loan.id, rightCell(rupee(lr.rp)), rightCell(rupee(lr.ri)), rightCell('<b>'+rupee(lr.rp+lr.ri)+'</b>'), lr.foreclose?badge('Foreclosure — will Close','red'):(lr.override?badge('Adjustment','amber'):'')]); }));
  const foreclosingCount = p.memberEntries.reduce((s,r)=>s+r.loanRows.filter(lr=>lr.foreclose).length,0);
  const withdrawingCount = p.memberEntries.filter(r=>r.wd>0).length;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Meeting Summary — ${fmtDate(p.date)}${p.place?(' — '+esc(p.place)):''}</h3>
    <div class="msg amber" style="margin-top:0"><b>Not posted yet.</b> This is only a review — tap <b>Confirm &amp; Post Meeting</b> below to actually save it to the books. Closing this screen any other way (the × above, tapping outside, or Back to Edit) discards everything entered and posts nothing.</div>
    ${p.minutes && p.minutes.length ? `<p class="hint">Minutes recorded: ${p.minutes.length} agenda item(s)</p>` : ''}
    <div class="grid cols2">
      ${stat('Members Present', p.present+' / '+p.totalMembers)}
      ${stat('Saving / Repaying / Multi-Loan', p.savingCount+' / '+p.repayingCount+' / '+p.multiLoanRepayCount)}
      ${stat('Savings Collected', rupee(p.totals.savings))}
      ${stat('Principal Recovered', rupee(p.totals.principal))}
      ${stat('Interest Received', rupee(p.totals.interest))}
      ${stat('Fine Received', rupee(p.totals.fines))}
      ${stat('Savings Withdrawn', rupee(p.totals.withdrawals)+(withdrawingCount?(' <span class="hint">('+withdrawingCount+' member'+(withdrawingCount>1?'s':'')+')</span>'):''))}
      ${stat('New Loans Disbursed', rupee(p.totals.newLoans))}
      ${stat('Meeting Expenses', rupee(p.totals.expenses) + (p.expense&&p.expense.approvedBy?(' <span class="hint">(Approved: '+esc(p.expense.approvedBy)+')</span>'):''))}
      ${stat(p.mode==='CASH'?'Cash Collection':'Bank Collection', rupee(p.totalCollection))}
      ${stat('Proposed Bank Deposit', p.deposit?rupee(p.deposit.amount):'—')}
      ${stat('Net Cash Remaining', p.mode==='CASH'?rupee(Math.round((p.netCash-(p.deposit?p.deposit.amount:0))*100)/100):'—')}
    </div>
    ${memberRows.length ? `<h4 style="margin-top:12px">Member-wise</h4>${tbl(['Member','Savings','Loan Repayment','Fine','Withdrawal','Net Total'], memberRows)}` : ''}
    ${loanRows.length ? `<h4 style="margin-top:10px">Loan-wise</h4>${tbl(['Member','Loan ID','Principal','Interest','Total',''], loanRows)}` : ''}
    ${foreclosingCount ? `<div class="msg info" style="margin-top:10px"><b>${foreclosingCount} loan(s) will be marked CLOSED</b> on posting — their Principal/Interest above already include up-to-date interest calculated to ${fmtDate(p.date)}, not the original full schedule.</div>` : ''}
    ${p.anyOverrideUsed ? `<div class="msg info" style="margin-top:10px"><b>Authorised Adjustment:</b> ${esc(p.adjustmentReason)}<br>Marked loan repayments/withdrawals above exceed the amount normally due — this reason will be recorded in the audit trail and in that transaction's narration.</div>` : ''}
    ${p.dupWarnings && p.dupWarnings.length ? `<div class="msg err" style="margin-top:10px">Possible duplicate entr${p.dupWarnings.length>1?'ies':'y'}:<br>${p.dupWarnings.map(esc).join('<br>')}<br>You can still post if this is intentional (e.g. a genuine second payment).</div>
    <div class="field" style="margin-top:10px"><label style="display:flex;align-items:center;gap:6px;font-weight:normal"><input type="checkbox" id="dupConfirmChk" onchange="toggleDupConfirmButton()" style="width:auto"> I have checked the possible duplicate entries and confirm that this posting is intentional. / मैंने संभावित डुप्लिकेट प्रविष्टियों की जांच कर ली है और पुष्टि करता/करती हूं कि यह पोस्टिंग जानबूझकर की जा रही है।</label></div>` : ''}
    ${p.reconDiff!=null && p.reconDiff!==0 ? `<div class="msg err" style="margin-top:10px">Counted amount (${rupee(p.actualReceived)}) differs from entries by ${rupee(Math.abs(p.reconDiff))}. You can still post — the difference is saved with the meeting for follow-up.</div>` : ''}
    <p class="hint" style="margin-top:10px">Nothing has been posted yet. Review the figures, then confirm to create all accounting entries in one step.</p>
    <div class="row" style="margin-top:10px">
      <button class="btn" id="confirmPostBtn" ${p.dupWarnings && p.dupWarnings.length ? 'disabled' : ''} onclick="confirmPostMeeting()">Confirm &amp; Post Meeting</button>
      <button class="btn secondary" onclick="closeModal()">Back to Edit</button>
    </div>`, true);
}
// Enables the Confirm & Post Meeting button only once the duplicate-confirmation checkbox above it
// is ticked — a convenience layer only; confirmPostMeeting() itself re-checks this independently,
// since the button being enabled/clicked is never by itself treated as confirming a duplicate.
function toggleDupConfirmButton(){
  const chk = document.getElementById('dupConfirmChk');
  const btn = document.getElementById('confirmPostBtn');
  if(btn) btn.disabled = !(chk && chk.checked);
}
// PASS 2: everything below was already validated in postMeeting(), so this loop posts the
// whole meeting — every loan repayment tagged with its own loanId — in one uninterrupted
// pass. The meeting record is only saved if every posting succeeds.
function confirmPostMeeting(){
  const p = PENDING_MEETING_PLAN; if(!p) return;
  // Explicit duplicate confirmation: when a possible duplicate was flagged, the ordinary Confirm
  // & Post tap is NOT itself treated as confirming it — the Secretary must separately tick the
  // "I have checked the possible duplicate entries..." checkbox shown on the review screen (its
  // button is also left disabled until then, but that is only a convenience; this check is what
  // actually enforces it, in case this is ever reached another way). PENDING_MEETING_PLAN is
  // deliberately NOT claimed/nulled here, so ticking the box and pressing Confirm & Post again
  // still works normally.
  if(p.dupWarnings && p.dupWarnings.length){
    const chk = document.getElementById('dupConfirmChk');
    if(!chk || !chk.checked){
      flash('error','Please tick "I have checked the possible duplicate entries and confirm that this posting is intentional" above before posting — a possible duplicate was detected and must be explicitly confirmed. / कृपया पोस्ट करने से पहले ऊपर दिया गया पुष्टिकरण चेकबॉक्स चुनें — एक संभावित डुप्लिकेट पाया गया है।');
      return;
    }
  }
  // Claim this plan immediately, before doing anything else — this is what actually protects
  // against "Confirm & Post Meeting" being fired twice for the same tap (a real risk on some touch
  // devices, which can occasionally dispatch a duplicate click event for a single physical tap):
  // whichever call runs first sees PENDING_MEETING_PLAN still set and claims it by nulling it right
  // away, so a second call — however it arrives, and even if this function later throws partway
  // through posting — always finds PENDING_MEETING_PLAN already null and returns immediately at the
  // guard above, rather than re-posting the same meeting a second time.
  PENDING_MEETING_PLAN = null;
  // True all-or-nothing posting: snapshot EVERY structure this pass (including the final
  // persistence step) can mutate BEFORE doing anything, so that if postTxn() throws partway
  // through (e.g. a period was closed in another tab between validation and confirmation), OR the
  // final save-to-storage step itself fails, the catch block below can restore DB to EXACTLY its
  // pre-posting state — no half-posted meeting, no orphaned transactions, no stray audit entries,
  // no bank-loan due-date drift, and no ID sequence drift. Transactions, loans and meetings are
  // only ever appended (push), so truncating back to their original length removes exactly what
  // this attempt added; the audit log is prepended (unshift), so it is restored by reassigning the
  // whole array back.
  const snapshot = { txnLen: DB.transactions.length, auditLog: DB.auditLog.slice(), loansLen: DB.loans.length,
    meetingsLen: DB.meetings.length, seq: DB.seq,
    // A foreclosure mutates an EXISTING loan record's status/nextDueDate in place — a plain
    // length-truncate (which only undoes pushes) can't undo that, so its previous values are
    // captured here explicitly and restored in the catch block below if anything later fails.
    loanStates: p.memberEntries.flatMap(r=>r.loanRows).filter(lr=>lr.foreclose).map(lr=>({loan:lr.loan, status:lr.loan.status, nextDueDate:lr.loan.nextDueDate})),
    // Action points are only ever appended or have a field mutated in place (never removed), so a
    // deep clone taken here is enough to fully restore them if posting fails partway through.
    actionPoints: JSON.parse(JSON.stringify(DB.actionPoints||[])),
    // touchBankLoanDueDate() mutates an EXISTING bank-loan facility's nextDueDate in place (never
    // adds/removes a facility) — a full deep clone of the array's current values is captured so
    // the complete mutable state can be restored exactly, not just the one field this particular
    // call happens to touch.
    bankLoans: JSON.parse(JSON.stringify(DB.bankLoans||[])) };
  const meetingId = nextId('MTG');
  // Tracks whether every accounting entry/record for this meeting was built successfully and only
  // the final "save to storage" step remains — used purely to choose the right failure message
  // below (a persistence failure is reported differently from a validation/posting-time failure).
  let reachedPersistStep = false;
  try{
    p.memberEntries.forEach(r=>{
      if(r.sav>0) postTxn({date:p.date,type:'Savings',debit:p.mode,credit:'MEMBER_SAVINGS',amount:r.sav,memberId:r.m.id,meetingId,bankLoanId:p.modeBankLoanId,narration:'Meeting savings — '+r.m.name});
      if(r.wd>0){
        const wdAdjTag = r.wdOverride ? ' [Authorised Adjustment: '+p.adjustmentReason+']' : '';
        postTxn({date:p.date,type:'Savings Withdrawal',debit:'MEMBER_SAVINGS',credit:p.mode,amount:r.wd,memberId:r.m.id,meetingId,bankLoanId:p.modeBankLoanId,narration:'Savings withdrawal — '+r.m.name+wdAdjTag});
        if(r.wdOverride) logAudit('AUTHORISED_ADJUSTMENT', 'Savings withdrawal ('+r.m.name+'): '+rupee(r.wd)+' exceeded her available balance — reason: '+p.adjustmentReason);
      }
      r.loanRows.forEach(lr=>{
        const adjTag = lr.override ? ' [Authorised Adjustment: '+p.adjustmentReason+']' : (lr.foreclose ? ' [Foreclosure — up-to-date interest to '+fmtDate(p.date)+']' : '');
        if(lr.rp>0) postTxn({date:p.date,type: lr.foreclose?'Loan Foreclosure':'Loan Repayment',debit:p.mode,credit:'MEMBER_LOANS',amount:lr.rp,memberId:r.m.id,loanId:lr.loan.id,meetingId,bankLoanId:p.modeBankLoanId,narration:(lr.foreclose?'Foreclosure — principal — ':'Principal repayment — ')+r.m.name+' ('+lr.loan.id+')'+adjTag});
        if(lr.ri>0) postTxn({date:p.date,type: lr.foreclose?'Loan Foreclosure':'Interest Received',debit:p.mode,credit:'INTEREST_INCOME',amount:lr.ri,memberId:r.m.id,loanId:lr.loan.id,meetingId,bankLoanId:p.modeBankLoanId,narration:(lr.foreclose?'Foreclosure — interest to date — ':'Interest received — ')+r.m.name+' ('+lr.loan.id+')'+adjTag});
        if(lr.override) logAudit('AUTHORISED_ADJUSTMENT', 'Loan '+lr.loan.id+' ('+r.m.name+'): principal '+rupee(lr.rp)+' / interest '+rupee(lr.ri)+' exceeded amount due — reason: '+p.adjustmentReason);
        if(lr.foreclose){
          lr.loan.status = 'Closed';
          lr.loan.nextDueDate = '';
          logAudit('LOAN_FORECLOSURE', 'Loan '+lr.loan.id+' ('+r.m.name+') foreclosed at the meeting on '+p.date+' — principal '+rupee(lr.rp)+' + up-to-date interest '+rupee(lr.ri)+' — loan marked Closed.');
        }
      });
      if(r.fine>0) postTxn({date:p.date,type:'Fine',debit:p.mode,credit:'FINE_INCOME',amount:r.fine,memberId:r.m.id,meetingId,bankLoanId:p.modeBankLoanId,narration:'Fine/penalty — '+r.m.name});
    });
    if(p.newLoan){
      const loan = { id: nextId('LOAN'), memberId:p.newLoan.memberId, purpose:p.newLoan.purpose,
        sanctionDate:p.date, disbursementDate:p.date, principal:p.newLoan.amount, interestRate:p.newLoan.rate,
        instalments:p.newLoan.inst, frequency:'Monthly', interestMethod:'reducing', status:'Active', nextDueDate: addPeriod(p.date,1,'Monthly') };
      DB.loans.push(loan);
      postTxn({date:p.date,type:'Disbursement',debit:'MEMBER_LOANS',credit:p.mode,amount:loan.principal,memberId:loan.memberId,loanId:loan.id,meetingId,bankLoanId:p.modeBankLoanId,narration:'Loan disbursed — '+memberName(loan.memberId)});
      logAudit('LOAN_SANCTION', loan.id+' sanctioned & disbursed for '+memberName(loan.memberId)+' — '+rupee(loan.principal)+' (via meeting)');
    }
    if(p.expense){
      const expNarration = p.expense.narration + ' — Approved by ' + p.expense.approvedBy;
      postTxn({date:p.date,type:'Expense',debit:'EXP_'+p.expense.cat,credit:p.mode,amount:p.expense.amount,meetingId,bankLoanId:p.modeBankLoanId,narration:expNarration});
    }
    // If the whole meeting's collection mode is a CC/TL account, every movement above has just
    // been posted against it — start its due-reminder schedule now if this was its first-ever
    // movement, exactly as a Drawal from Bank Loan to SHG would (see touchBankLoanDueDate()).
    if(p.modeBankLoanId) touchBankLoanDueDate(p.modeBankLoanId, p.date);
    if(p.deposit){
      let narration = 'Cash deposited to bank (meeting collection)';
      if(p.deposit.bankAccount) narration += ' — '+p.deposit.bankAccount;
      if(p.deposit.ref) narration += ' · Ref# '+p.deposit.ref;
      if(p.deposit.remarks) narration += ' · '+p.deposit.remarks;
      postTxn({date:p.deposit.date,type:'Bank Deposit',debit:'BANK',credit:'CASH',amount:p.deposit.amount,meetingId,narration});
    }
    // Closing Cash AS ON THE MEETING DATE, computed from the ledger up to and including that date —
    // never today's live balance, which for a backdated meeting could include later movements this
    // meeting's own closing figure must not reflect (point 29). All of this meeting's own entries
    // above are already posted (dated p.date), so they are correctly included.
    const closingCash = accountBalance('CASH', {upToDate:p.date});
    DB.meetings.push({id:meetingId, date:p.date, place:p.place||'', totalMembers:p.totalMembers, present:p.present, presentIds:p.presentIds, absentIds:p.absentIds,
      totals:p.totals, actualReceived:p.actualReceived, mode:p.mode, closingCash, minutes:p.minutes||[],
      enterprise: p.enterprise||null, nextMeetingDate: p.nextMeetingDate||'',
      bankDeposit: p.deposit ? {amount:p.deposit.amount, bankAccount:p.deposit.bankAccount, ref:p.deposit.ref} : null,
      postedBy: DB.settings.currentUserName, postedAt: nowStamp()});
    // Action points are a tracking list only — never a ledger posting — so reconciling them here
    // (after every postTxn() above has already succeeded) can never duplicate or affect a financial
    // entry; see reconcileActionPointsFromMeeting()'s own comment for exactly what it does.
    reconcileActionPointsFromMeeting(meetingId, p.minutes, p.date);
    if(p.dupWarnings && p.dupWarnings.length){
      logAudit('DUPLICATE_CONFIRMED', meetingId+' — Secretary confirmed posting despite possible duplicate(s): '+p.dupWarnings.join(' | '));
    }
    logAudit('POST_MEETING', meetingId+' on '+p.date+' — '+p.present+'/'+p.totalMembers+' present, total collection '+rupee(p.totalCollection));
    // Every accounting entry and record for this meeting has been built successfully in memory —
    // but it is not actually "posted" until it has survived to storage. Persist now, BEFORE
    // telling the user it succeeded; if this throws (e.g. device storage is full), the catch
    // block below rolls back every single change made above, exactly as if none of it had ever
    // been attempted, and the user is never shown "Meeting Posted" for data that was not saved.
    reachedPersistStep = true;
    saveDBOrThrow();
    let msg = 'Meeting posted. All registers, ledgers, loan positions and grading update automatically.';
    if(p.reconDiff!=null && p.reconDiff!==0) msg += ' Counted-vs-entries difference of '+rupee(Math.abs(p.reconDiff))+' was saved with the meeting.';
    if(p.mode==='CASH' && !p.deposit && p.totalCollection>0) msg += ' Remember to deposit cash collected when convenient (Transfer Funds).';
    MEETING_STEP = 1; MEETING_AGENDA = freshMeetingAgenda().map(it=>Object.assign({decision:'', responsible:'', targetDate:'', status:''}, it));
    MEETING_ENTERPRISE = {sales:'',purchases:'',expenses:'',profit:'',stock:'',workingCapital:'',problems:'',nextPlan:''};
    closeModal();
    flash('ok', msg);
    ROUTE='meetings'; render();
  }catch(e){
    // Roll back to the exact pre-posting snapshot — nothing from this attempt survives, whether it
    // failed mid-posting or only at the final "save to storage" step.
    DB.transactions.length = snapshot.txnLen;
    DB.auditLog = snapshot.auditLog;
    DB.loans.length = snapshot.loansLen;
    DB.meetings.length = snapshot.meetingsLen;
    DB.seq = snapshot.seq;
    DB.actionPoints = snapshot.actionPoints;
    DB.bankLoans = snapshot.bankLoans;
    // Undo any foreclosure status change made above — a loan mutated in place is not covered
    // by truncating DB.loans.length, so it is restored explicitly from the snapshot taken
    // before this attempt began.
    snapshot.loanStates.forEach(s=>{ s.loan.status = s.status; s.loan.nextDueDate = s.nextDueDate; });
    // PENDING_MEETING_PLAN was already claimed (set to null) above, so there is no stale plan left
    // sitting around to be accidentally re-confirmed.
    if(reachedPersistStep){
      // Every accounting entry built correctly but saving to storage itself failed — the rollback
      // above already undid all of it in memory; this message makes unmistakably clear that
      // nothing was actually posted, matching exactly what is true on disk.
      flash('error', 'Meeting could not be saved. No accounting entry has been posted. / बैठक सुरक्षित नहीं हो सकी। कोई भी लेखा प्रविष्टि पोस्ट नहीं की गई है। ('+e.message+')');
    } else {
      flash('error', 'Posting failed: '+e.message+' — no part of this meeting was saved (all changes rolled back).');
    }
    closeModal();
    // render() persists this rolled-back (clean) state right away — the same storage write that
    // just failed above is attempted again here with nothing extra in it, so storage is never left
    // holding a half-written meeting; if storage is still unavailable, render()'s own save attempt
    // surfaces the usual persistent "could not save" banner on every screen until resolved.
    render();
  }
}
// Records the SHG physically moving cash into the bank — Debit Bank, Credit Cash — outside
// of a meeting (e.g. depositing cash collected on an earlier date). It is only a transfer,
// never income or expense, so it can never affect Trial Balance or Income & Expenditure.
// Generalised transfer between the SHG's own liquid funds — Cash, Bank, UPI — in any
// direction. This is never income or expense, only a movement between asset accounts, so it
// never touches Income & Expenditure or the Trial Balance's net position.
// Records interest the bank has credited to the SHG's own savings/CC account — Debit Bank,
// Credit Interest Earned on Bank Deposits. This is genuine income (unlike a Cash/Bank transfer)
// and flows into Income & Expenditure and Corpus like any other income account.
function bankInterestForm(){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Record Bank Interest Credited</h3>
  <p class="hint">Interest the bank has credited to the SHG's savings/CC account (e.g. quarterly or half-yearly interest). This is income — it never affects Cash.</p>
  <form onsubmit="return saveBankInterest(event)">
    <div class="row">
      <div class="field"><label>Date Credited</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Amount ₹ *</label><input type="number" min="0.01" step="0.01" name="amount" required></div>
    </div>
    <div class="field"><label>Narration</label><input name="narration" placeholder="e.g. Interest credited by bank — Q2"></div>
    <button class="btn" type="submit">Post</button>
  </form>`);
}
function saveBankInterest(ev){
  ev.preventDefault(); const f = new FormData(ev.target);
  try{
    const date = f.get('date')||todayStr(), amount = parseFloat(f.get('amount'))||0;
    if(amount<=0) throw new Error('Enter an interest amount greater than zero.');
    postTxn({date, type:'Bank Interest Credited', debit:'BANK', credit:'BANK_INTEREST', amount, narration: f.get('narration')||'Interest credited by bank'});
    closeModal(); flash('ok','Bank interest recorded.'); render();
  }catch(e){ flash('error', e.message); render(); }
  return false;
}
function depositToBankForm(){
  const balances = {CASH:accountBalance('CASH'), BANK:accountBalance('BANK'), UPI:accountBalance('UPI')};
  const banks = DB.profile.banks||[];
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Transfer Between Cash / Bank / UPI</h3>
  <p class="hint">Cash: <b>${rupee(balances.CASH)}</b> · Bank: <b>${rupee(balances.BANK)}</b> · UPI: <b>${rupee(balances.UPI)}</b></p>
  <form onsubmit="return postDepositToBank(event)">
    <div class="row">
      <div class="field"><label>From *</label><select name="fromAcct" id="transferFrom" onchange="guardTransferAccounts()" required><option value="CASH">Cash</option><option value="BANK">Bank</option><option value="UPI">UPI</option></select></div>
      <div class="field"><label>To *</label><select name="toAcct" id="transferTo" onchange="guardTransferAccounts()" required><option value="BANK">Bank</option><option value="CASH">Cash</option><option value="UPI">UPI</option></select></div>
    </div>
    <div class="row">
      <div class="field"><label>Transfer Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Amount ₹ *</label><input type="number" min="0.01" step="0.01" name="amount" required></div>
    </div>
    <div class="row">
      <div class="field"><label>Bank Account (if applicable)</label><select name="bankAccount">${banks.length ? banks.map(b=>`<option value="${esc(b.bank+' - '+b.accno)}">${esc(b.bank)} — ${esc(b.accno)}</option>`).join('') : `<option value="">Not specified</option>`}</select></div>
      <div class="field"><label>Reference No. (UTR / Deposit slip)</label><input name="ref"></div>
    </div>
    <div class="field"><label>Remarks</label><input name="remarks"></div>
    <button class="btn" type="submit">Post Transfer</button>
  </form>`);
}
function guardTransferAccounts(){
  const from = document.getElementById('transferFrom'), to = document.getElementById('transferTo');
  if(from && to && from.value===to.value){
    const opts = ['CASH','BANK','UPI'];
    to.value = opts.find(o=>o!==from.value);
  }
}
function postDepositToBank(ev){
  ev.preventDefault(); const f = new FormData(ev.target);
  try{
    const date = f.get('date'), amount = parseFloat(f.get('amount'))||0, fromAcct = f.get('fromAcct'), toAcct = f.get('toAcct'),
      bankAccount = f.get('bankAccount')||'', ref = f.get('ref')||'', remarks = f.get('remarks')||'';
    if(amount<=0) throw new Error('Enter a transfer amount greater than zero.');
    if(fromAcct===toAcct) throw new Error('"From" and "To" must be different accounts.');
    const fromBal = accountBalance(fromAcct);
    if(amount > fromBal+0.5) throw new Error('Transfer amount ('+rupee(amount)+') exceeds the balance in '+accountLabel(fromAcct)+' ('+rupee(fromBal)+'). Reduce the amount to match what is actually being moved.');
    let narration = accountLabel(fromAcct)+' transferred to '+accountLabel(toAcct);
    if(bankAccount) narration += ' — '+bankAccount;
    if(ref) narration += ' · Ref# '+ref;
    if(remarks) narration += ' · '+remarks;
    postTxn({date, type:'Fund Transfer', debit:toAcct, credit:fromAcct, amount, narration, allowLegacyUPI:true});
    closeModal(); flash('ok','Transfer posted — Cash Book, Bank Book and UPI Book now reconcile automatically.'); render();
  }catch(e){ flash('error', e.message); render(); }
  return false;
}
function addMonths(dateStr,n){
  const d = new Date(dateStr+'T00:00:00'); d.setMonth(d.getMonth()+n); return d.toISOString().slice(0,10);
}
// Advances a date by n instalment periods according to a loan's repayment frequency
// (Weekly/Fortnightly/Monthly for member loans; Monthly/Quarterly/Half-Yearly/Yearly also used
// by Bank Loan (TL/CC) facilities, whose instalment/interest cycles run longer). Used for
// nextDueDate on both member loans and bank facilities, and for the member loan repayment schedule.
function addPeriod(dateStr, n, frequency){
  if(frequency==='Weekly'){ const d=new Date(dateStr+'T00:00:00'); d.setDate(d.getDate()+7*n); return d.toISOString().slice(0,10); }
  if(frequency==='Fortnightly'){ const d=new Date(dateStr+'T00:00:00'); d.setDate(d.getDate()+14*n); return d.toISOString().slice(0,10); }
  if(frequency==='Quarterly') return addMonths(dateStr, 3*n);
  if(frequency==='Half-Yearly') return addMonths(dateStr, 6*n);
  if(frequency==='Yearly') return addMonths(dateStr, 12*n);
  return addMonths(dateStr, n);
}
