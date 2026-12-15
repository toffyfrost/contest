import { randomUUID } from "crypto";

const CRITERIA = [
  {
    name: "ความสนุกสนานและเอ็นเตอร์เทน",
    max_score: 40,
    description:
      "สร้างรอยยิ้ม เสียงหัวเราะ และความคึกคักให้ผู้ชม\nจังหวะการแสดงน่าติดตาม ไม่น่าเบื่อ มีส่วนร่วมกับคนดู/กรรมการ\nความมั่นใจและอินเนอร์ของนักแสดงบนเวที",
  },
  {
    name: "ความพร้อมเพรียงและความคิดสร้างสรรค์",
    max_score: 30,
    description:
      "จังหวะการเต้น การร้อง หรือการรับ-ส่งมุกสอดคล้องกัน ซ้อมมาดี\nไอเดียการนำเสนอแปลกใหม่ น่าสนใจ มีลูกเล่นหรือการหักมุมที่คาดไม่ถึง",
  },
  {
    name: "เครื่องแต่งกายและพร็อพตรงธีมงานวัด",
    max_score: 20,
    description:
      "การแต่งกายเข้ากับธีม \"งานวัดย้อนยุค\"\nการใช้อุปกรณ์ประกอบฉาก (Props) เสริมการแสดงได้อย่างสร้างสรรค์และปลอดภัย",
  },
  { name: "การรักษาเวลาในการแสดง (5–7 นาที)", max_score: 10, description: "แสดงจบภายในเวลาที่กำหนด" },
];

const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();

/** Initial data. Demo judges/teams are synthetic and clearly labelled. */
export function demoSeed(withDemo = true) {
  const now = new Date().toISOString();
  return {
    members: [],
    events: [
      {
        id: 1,
        name: "ชิงช้าสวรรค์คอนเทสต์",
        tagline: "ประกวดการแสดงโชว์ ชิงเงินรางวัลรวม 6,000 บาท",
        description: "การประกวดการแสดงในงานเลี้ยงปีใหม่ของพนักงาน ธีม \"งานวัดย้อนยุค\"",
        rules:
          "ทีมละ 3 คนขึ้นไป\nแนวการแสดงอิสระในสไตล์งานวัดย้อนยุค\nเวลาแสดงทีมละ 5–7 นาที\nส่งไฟล์เพลงให้ฝ่ายการตลาดภายใน 21 ธันวาคม 2569\nผลการตัดสินของกรรมการถือเป็นที่สิ้นสุด",
        venue: "",
        event_date: "2026-12-24",
        register_deadline: "2026-12-20",
        poster_url: null,
        poster_url_en: null,
        poster_url_my: null,
        prizes: "ชนะเลิศ 3,000 บาท\nรองชนะเลิศอันดับ 1 2,000 บาท\nรองชนะเลิศอันดับ 2 1,000 บาท",
        contact: "ฝ่ายการตลาด",
        min_members: 3,
        registration_open: true,
        show_board: false,
        act_minutes_min: 5,
        act_minutes_max: 7,
        mc_key: randomUUID().replace(/-/g, "").slice(0, 16),
      },
    ],
    criteria: CRITERIA.map((c, i) => ({ id: randomUUID(), sort: i + 1, ...c })),
    judges: withDemo
      ? ["กรรมการตัวอย่าง 1", "กรรมการตัวอย่าง 2", "กรรมการตัวอย่าง 3"].map((name, i) => ({
          id: randomUUID(),
          sort: i + 1,
          name,
          title: "",
          photo_url: null,
          invite_code: code(),
          line_user_id: null,
          line_name: null,
        }))
      : [],
    teams: withDemo
      ? [
          ["ทีมตัวอย่าง ลิเกบัญชี", "ฝ่ายบัญชี", "ลิเกตลกเรื่องปิดงบไม่ลง"],
          ["ทีมตัวอย่าง รำวงไอที", "ฝ่ายไอที", "รำวงย้อนยุค ผสมเพลงลูกทุ่ง"],
          ["ทีมตัวอย่าง หมอลำขายของ", "ฝ่ายขาย", "หมอลำซิ่งขายสินค้าบริษัท"],
        ].map(([name, dept, act], i) => ({
          id: randomUUID(),
          line_user_id: `demo-${i}`,
          name,
          photo_url: null,
          bio: "ข้อมูลตัวอย่างสำหรับทดลองระบบ ลบได้ในหน้าแอดมิน",
          act_title: act,
          act_desc: "ข้อมูลตัวอย่าง",
          member_count: 4 + i,
          members: "",
          lead_name: "ตัวอย่าง",
          lead_phone: "000-000-0000",
          lead_line: "",
          department: dept,
          status: "approved",
          perform_order: i + 1,
          created_at: now,
        }))
      : [],
    scores: [],
    submissions: [],
    stage_state: [{ id: 1, current_team_id: null, phase: "idle", started_at: null, pulse: 0 }],
  };
}
