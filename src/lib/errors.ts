import { translateContent, type Language } from "./translations";

const messages = new Map<string, [string, string]>([
  ["กรุณาตรวจสอบคำแปลและต้นฉบับอีกครั้ง", ["Check the original and both translations again.", "မူရင်းနှင့် ဘာသာပြန်နှစ်ခုကို ထပ်မံစစ်ဆေးပါ။"]],
  ["รับรองผลแล้ว กรุณาเปิดแก้ใบคะแนนหรือเริ่มรอบใหม่", ["Results certified. Reopen a scorecard or start a new round.", "ရလဒ်များ အတည်ပြုပြီးပါပြီ။ အမှတ်စာရင်းကို ပြန်ဖွင့်ပါ သို့မဟုတ် နောက်တစ်ကျော့ စပါ။"]],
  ["ดำเนินการไม่สำเร็จ", ["Action failed.", "လုပ်ဆောင်မှု မအောင်မြင်ပါ။"]],
  ["บันทึกคะแนนไม่สำเร็จ", ["Could not save scores.", "အမှတ်များ သိမ်း၍မရပါ။"]],
  ["เชื่อมต่อเซิร์ฟเวอร์ไม่ได้", ["Cannot connect to the server.", "ဆာဗာနှင့် ချိတ်ဆက်၍မရပါ။"]],
  ["สิทธิ์ไม่ถูกต้อง", ["Invalid role.", "သတ်မှတ်ထားသော အခွင့်အရေး မမှန်ပါ။"]],
  ["รองรับเฉพาะไฟล์ JPG, PNG, WEBP", ["Only JPG, PNG and WEBP files are supported.", "JPG၊ PNG နှင့် WEBP ဖိုင်များသာ အသုံးပြုနိုင်သည်။"]],
  ["ไม่พบสมาชิก", ["Member not found.", "အဖွဲ့ဝင်ကို ရှာမတွေ့ပါ။"]],
  ["ขั้นประกาศไม่ถูกต้อง", ["Invalid announcement step.", "ရလဒ်ကြေညာသည့် အဆင့် မမှန်ပါ။"]],
  ["พิมพ์คำยืนยันไม่ถูกต้อง", ["The confirmation text does not match.", "အတည်ပြုစာသား မကိုက်ညီပါ။"]],
  ["ชื่อทีมนี้มีคนใช้แล้ว", ["This team name is already taken.", "ဤအဖွဲ့အမည်ကို အသုံးပြုပြီးဖြစ်သည်။"]],
  ["ปิดรับสมัครแล้ว", ["Registration is closed.", "စာရင်းပိတ်ပါပြီ။"]],
  ["ปิดรับสมัครแล้ว แก้ไขข้อมูลไม่ได้", ["Registration is closed. Changes are no longer allowed.", "စာရင်းပိတ်ပြီးဖြစ်၍ အချက်အလက် ပြင်ဆင်၍မရတော့ပါ။"]],
  ["กรุณาใส่ชื่อชุดการแสดง", ["Enter the performance title.", "ဖျော်ဖြေမှုအမည် ထည့်ပါ။"]],
  ["กรุณาใส่ชื่อและเบอร์โทรหัวหน้าทีมให้ถูกต้อง", ["Enter a valid team leader name and phone number.", "အဖွဲ့ခေါင်းဆောင်၏ အမည်နှင့် ဖုန်းနံပါတ်ကို မှန်ကန်စွာ ထည့်ပါ။"]],
  ["กรุณาใส่ชื่อกรรมการ", ["Enter the judge’s name.", "ဒိုင်အမည် ထည့်ပါ။"]],
  ["รายชื่อกรรมการใช้ชุดกลางร่วมกันทุกกิจกรรม จัดการได้ที่แท็บกรรมการ", ["The same judge roster is shared by all activities. Manage it in the Judges tab.", "လှုပ်ရှားမှုအားလုံးတွင် ဒိုင်စာရင်းတစ်ခုတည်းကို အသုံးပြုသည်။ ဒိုင် tab တွင် စီမံပါ။"]],
  ["กรรมการทุกท่านต้องผูก LINE ก่อนปิดโหวต", ["Every judge must link LINE before voting closes.", "မဲပိတ်မီ ဒိုင်အားလုံး LINE ချိတ်ထားရပါမည်။"]],
  ["กรรมการทุกท่านต้องผูก LINE ก่อนเริ่มรอบตัดสิน", ["Every judge must link LINE before final judging starts.", "နောက်ဆုံးအဆင့်မစမီ ဒိုင်အားလုံး LINE ချိတ်ထားရပါမည်။"]],
  ["ปิดโหวตหรือเริ่มตัดสินแล้ว แก้รายชื่อกรรมการไม่ได้", ["The roster cannot change after voting closes or final judging starts.", "မဲပိတ်ပြီး သို့မဟုတ် နောက်ဆုံးအဆင့်စပြီးပါက ဒိုင်စာရင်း ပြင်၍မရပါ။"]],
  ["ระหว่างเปิดโหวต เพิ่ม ลบ หรือยกเลิกกรรมการไม่ได้", ["Judges cannot be added, removed, or unlinked while voting is open.", "မဲဖွင့်ထားစဉ် ဒိုင်ထည့်ခြင်း၊ ဖယ်ရှားခြင်း သို့မဟုတ် LINE ဖြုတ်ခြင်း မပြုနိုင်ပါ။"]],
  ["กรุณาใส่ชื่อทีม", ["Enter the team name.", "အဖွဲ့အမည် ထည့်ပါ။"]],
  ["ไม่พบไฟล์", ["File not found.", "ဖိုင်ကို ရှာမတွေ့ပါ။"]],
  ["ไฟล์ใหญ่เกิน 4MB", ["The file exceeds 4 MB.", "ဖိုင်အရွယ်အစား 4 MB ကျော်နေသည်။"]],
  ["กรุณาเลือกไฟล์รูปภาพ", ["Choose an image file.", "ပုံဖိုင် ရွေးပါ။"]],
  ["ไม่พบทีม", ["Team not found.", "အဖွဲ့ကို ရှာမတွေ့ပါ။"]],
  ["ต้องมีหัวข้อการให้คะแนนอย่างน้อย 1 หัวข้อ", ["Add at least one scoring criterion.", "အမှတ်ပေးစံနှုန်း အနည်းဆုံး တစ်ခု ထည့်ပါ။"]],
  ["บัญชีนี้ไม่ใช่กรรมการ", ["This account is not registered as a judge.", "ဤအကောင့်သည် ဒိုင်အဖြစ် စာရင်းသွင်းထားခြင်း မရှိပါ။"]],
  ["ลิงก์พิธีกรไม่ถูกต้อง", ["Invalid MC link.", "အစီအစဉ်တင်ဆက်သူအတွက် လင့်ခ် မမှန်ပါ။"]],
  ["บัญชี LINE นี้ยังไม่ได้รับสิทธิ์แอดมิน", ["This LINE account lacks admin access.", "ဤ LINE အကောင့်တွင် စီမံခွင့် မရှိသေးပါ။"]],
  ["ส่งคะแนนทีมนี้ไปแล้ว", ["Scores for this team have already been submitted.", "ဤအဖွဲ့အတွက် အမှတ်များ ပေးပို့ပြီးပါပြီ။"]],
  ["ไม่พบทีมหรือกรรมการ", ["Team or judge not found.", "အဖွဲ့ သို့မဟုတ် ဒိုင်ကို ရှာမတွေ့ပါ။"]],
  ["รหัสผ่านไม่ถูกต้อง", ["Incorrect password.", "စကားဝှက် မမှန်ပါ။"]],
  ["กรุณาระบุเหตุผลและใบคะแนนที่ส่งแล้ว", ["Provide a reason and select a submitted scorecard.", "အကြောင်းပြချက် ထည့်ပြီး ပေးပို့ထားသော အမှတ်စာရင်းကို ရွေးပါ။"]],
  ["รหัสนี้ถูกใช้โดยบัญชีอื่นแล้ว แจ้งแอดมินเพื่อรีเซ็ต", ["Another account has used this code. Ask an admin to reset it.", "အခြားအကောင့်က ဤကုဒ်ကို သုံးထားပြီးပါပြီ။ ပြန်လည်သတ်မှတ်ရန် စီမံသူကို ဆက်သွယ်ပါ။"]],
  ["รหัสกรรมการไม่ถูกต้อง", ["Incorrect judge code.", "ဒိုင်ကုဒ် မမှန်ပါ။"]],
  ["ทีมนี้ปิดรับคะแนนแล้ว", ["Scoring has closed for this team.", "ဤအဖွဲ့အတွက် အမှတ်ပေးချိန် ပြီးဆုံးပါပြီ။"]],
  ["ยังไม่ได้รับรองผลหรือขั้นประกาศไม่ถูกต้อง", ["Results are uncertified or the announcement step is invalid.", "ရလဒ်များ အတည်မပြုရသေးပါ သို့မဟုတ် ကြေညာသည့် အဆင့် မမှန်ပါ။"]],
  ["รับรองผลแล้ว", ["Results have already been certified.", "ရလဒ်များ အတည်ပြုပြီးပါပြီ။"]],
  ["ยังไม่มีเกณฑ์", ["No scoring criteria have been set.", "အမှတ်ပေးစံနှုန်း မသတ်မှတ်ရသေးပါ။"]],
  ["ต้องมีทีม กรรมการ และเกณฑ์", ["Teams, judges and scoring criteria are required.", "အဖွဲ့၊ ဒိုင်နှင့် အမှတ်ပေးစံနှုန်းများ လိုအပ်ပါသည်။"]],
  ["กรุณาเข้าสู่ระบบผ่าน LINE", ["Sign in with LINE.", "LINE ဖြင့် ဝင်ရောက်ပါ။"]],
  ["คะแนนไม่ครบหรือไม่ถูกต้อง", ["Scores are incomplete or invalid.", "အမှတ်များ မပြည့်စုံပါ သို့မဟုတ် မမှန်ပါ။"]],
  ["กรุณาระบุทีม กรรมการ และเหตุผล", ["Specify the team, judge and reason.", "အဖွဲ့၊ ဒိုင်နှင့် အကြောင်းပြချက်ကို ဖော်ပြပါ။"]],
  ["ไม่พบเวที", ["Stage not found.", "စင်မြင့်ကို ရှာမတွေ့ပါ။"]],
  ["กรุณาระบุเหตุผล", ["Provide a reason.", "အကြောင်းပြချက် ထည့်ပါ။"]],
  ["ไม่พบใบคะแนนที่ส่งแล้ว", ["Submitted scorecard not found.", "ပေးပို့ထားသော အမှတ်စာရင်းကို ရှာမတွေ့ပါ။"]],
  ["ไม่พบทีมที่กำลังแสดง", ["No team is currently performing.", "လက်ရှိ ဖျော်ဖြေနေသည့်အဖွဲ့ မရှိပါ။"]],
  ["ไม่พบกรรมการ", ["Judge not found.", "ဒိုင်ကို ရှာမတွေ့ပါ။"]],
]);

export function translateError(message: string, lang: Language): string {
  if (lang === "th") return message;
  const en = lang === "en";
  const pair = messages.get(message);
  if (pair) return pair[en ? 0 : 1];

  const members = /^สมาชิกต้องมีอย่างน้อย (\d+) คน$/.exec(message);
  if (members) return en
    ? `At least ${members[1]} team members are required.`
    : `အဖွဲ့ဝင် အနည်းဆုံး ${members[1]} ဦး လိုအပ်ပါသည်။`;

  const judge = /^บัญชีนี้เป็นกรรมการ "([\s\S]+)" อยู่แล้ว$/.exec(message);
  if (judge) return en
    ? `This account is already registered as judge “${judge[1]}”.`
    : `ဤအကောင့်ကို ဒိုင် “${judge[1]}” အဖြစ် စာရင်းသွင်းထားပြီးပါပြီ။`;

  const missing = /^ยังไม่ได้ให้คะแนน "([\s\S]*)"$/.exec(message);
  if (missing) {
    const name = translateContent(missing[1], lang);
    return en ? `Please score “${name}”.` : `“${name}” အတွက် အမှတ်ပေးပါ။`;
  }

  const invalid = /^คะแนน "([\s\S]*)" (?:ไม่ถูกต้อง|ต้องอยู่ระหว่าง 0–(\d+(?:\.\d+)?))$/.exec(message);
  if (invalid) {
    const name = translateContent(invalid[1], lang);
    const max = invalid[2];
    if (max) return en
      ? `The score for “${name}” must be between 0 and ${max}.`
      : `“${name}” အတွက် အမှတ်သည် 0 မှ ${max} အတွင်း ဖြစ်ရပါမည်။`;
    return en ? `Invalid score for “${name}”.` : `“${name}” အတွက် အမှတ် မမှန်ပါ။`;
  }

  const status = /^ผิดพลาด \((\d+)\)$/.exec(message);
  if (status) return `${en ? "Error" : "အမှား"} (${status[1]})`;
  return message;
}
