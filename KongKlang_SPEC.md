# KongKlang — Product & Development Specification

> **ชื่อผลิตภัณฑ์:** KongKlang (กองกลาง)  
> **คำอธิบาย:** ระบบบริหารเงินกองกลางและค่าใช้จ่ายร่วม สำหรับกลุ่มเพื่อน ครอบครัว กิจกรรม แผนก บริษัท และองค์กร  
> **Tagline:** รวมเงิน ใช้ร่วมกัน ตรวจสอบได้  
> **เอกสารนี้เป็น:** Single Source of Truth (SSOT) สำหรับการออกแบบและพัฒนาระบบ  
> **สถานะ:** Initial MVP Specification  
> **Hosting:** Vercel  
> **Database:** Neon PostgreSQL  
> **แนวทางแพลตฟอร์ม:** Mobile-first Responsive Web App ก่อน และเตรียมโครงสร้างให้ต่อยอดเป็น Mobile App ใน Phase ถัดไป

---

## 1. เป้าหมายผลิตภัณฑ์

KongKlang เป็น Web Application สำหรับจัดการเงินกองกลางและค่าใช้จ่ายร่วม ผู้ใช้สามารถสร้างกลุ่มหรือองค์กร ตั้งกองกลาง เชิญสมาชิก บันทึกเงินเข้า บันทึกเงินออก ติดตามยอดคงเหลือ และตรวจสอบประวัติได้อย่างโปร่งใส

ระบบต้องรองรับการทำงาน 2 รูปแบบในผลิตภัณฑ์เดียว:

1. **Shared Fund Mode — เงินกองกลาง:** สมาชิกนำเงินมารวมไว้กับผู้ดูแลหรือบัญชีที่กลุ่มกำหนด จากนั้นผู้มีสิทธิ์บันทึกการใช้จ่ายจากกองกลาง
2. **Shared Expense Mode — หารค่าใช้จ่าย:** สมาชิกแต่ละคนอาจสำรองจ่ายเอง แล้วระบบคำนวณส่วนแบ่งและยอดที่ต้องชำระคืนระหว่างสมาชิก

> ขอบเขต MVP เป็นระบบบันทึกและบริหารข้อมูลทางการเงิน ไม่ใช่ธนาคาร ไม่รับฝากเงิน ไม่ถือครองเงินแทนผู้ใช้ และไม่โอนเงินอัตโนมัติ การโอนเงินจริงเกิดขึ้นผ่านธนาคารหรือช่องทางภายนอก ผู้ใช้บันทึกและยืนยันรายการใน KongKlang

### 1.1 เป้าหมายหลัก

- สมาชิกทุกคนเห็นข้อมูลกองกลางชุดเดียวกันตามสิทธิ์และการอัปเดตล่าสุด
- ตรวจสอบได้ว่าเงินเข้าจากใคร เงินออกเพื่ออะไร ใครเป็นผู้บันทึก และมีหลักฐานหรือไม่
- แสดงยอดคงเหลือที่คำนวณจากรายการบัญชี ไม่ใช่ตัวเลขที่แก้ไขโดยตรง
- รองรับกลุ่มส่วนตัวและองค์กรหลายแห่งในระบบเดียว (Multi-tenant)
- ใช้งานผ่านมือถือได้สะดวกเป็นอันดับแรก
- พัฒนาและ Deploy บน Vercel โดยใช้ Neon PostgreSQL

### 1.2 สิ่งที่ไม่อยู่ใน MVP

- การเชื่อมต่อ Open Banking หรือดึงรายการธนาคารอัตโนมัติ
- การโอนเงินจริงหรือการเก็บเงินไว้ใน Wallet ของ KongKlang
- Native iOS / Android App
- OCR ใบเสร็จหรือ AI ตรวจสลิป
- ระบบบัญชีองค์กรเต็มรูปแบบ เช่น ภาษีซื้อ/ขาย, GL, Payroll
- การเชื่อมต่อ LINE, SMS หรือ Payment Gateway (ออกแบบจุดเชื่อมต่อไว้ได้ แต่ยังไม่ต้องพัฒนา)

---

## 2. กลุ่มผู้ใช้งานและกรณีใช้งาน

### 2.1 ประเภทพื้นที่ทำงาน

- Personal Group: เพื่อน ครอบครัว หรือกลุ่มส่วนตัว
- Activity Group: ทริปท่องเที่ยว งานเลี้ยง กิจกรรม
- Organization: บริษัทหรือองค์กร
- Department: แผนกภายในองค์กร
- Project / Event Fund: กองกลางเฉพาะโครงการหรือกิจกรรม

### 2.2 ตัวอย่างการใช้งาน

**กรณี A — ทริปท่องเที่ยว**
1. สมาชิกสร้างกลุ่ม “เที่ยวเชียงคาน”
2. กำหนดผู้ดูแลเงินและสมาชิก
3. สมาชิกโอนเงินให้ผู้ดูแลตามช่องทางภายนอก
4. ผู้ดูแลบันทึกเงินเข้าหรือสมาชิกส่งคำขอแจ้งชำระ
5. ผู้ดูแลบันทึกค่าอาหาร ค่าน้ำมัน ค่าที่พัก พร้อมแนบใบเสร็จ
6. สมาชิกเห็นรายการและยอดคงเหลือ
7. เมื่อจบทริป ระบบสรุปยอดและเงินที่ต้องคืน

**กรณี B — หารค่าใช้จ่าย**
1. สมาชิกสร้างกลุ่มและเพิ่มสมาชิก
2. สมาชิกคนหนึ่งสำรองจ่ายค่าอาหาร
3. บันทึกรายจ่ายและเลือกผู้ร่วมรับผิดชอบ
4. ระบบคำนวณส่วนแบ่งแบบเท่ากัน ตามสัดส่วน หรือกำหนดเอง
5. ระบบแสดงยอดสุทธิว่าใครต้องจ่ายให้ใคร
6. สมาชิกบันทึกการชำระคืนและผู้รับยืนยัน

**กรณี C — กองกลางองค์กร**
1. ผู้ดูแลองค์กรสร้างองค์กรและแผนก
2. สร้างกองทุนของแผนกหรือกิจกรรม
3. กำหนดผู้จัดการกองทุนและผู้อนุมัติ
4. กำหนดวงเงินและเงื่อนไขการอนุมัติ
5. ผู้จัดการบันทึกรายจ่ายและแนบหลักฐาน
6. ผู้อนุมัติอนุมัติหรือปฏิเสธ
7. สมาชิกหรือผู้ตรวจสอบดูรายงานตามสิทธิ์

---

## 3. หลักการออกแบบ UI/UX

### 3.1 Visual Direction

ออกแบบให้ **เรียบง่าย อบอุ่น เป็นมิตร สบายตา และดูน่าเชื่อถือ** ไม่ให้หน้าตาเหมือนระบบบัญชีที่ซับซ้อน

- Mobile-first: ออกแบบจากหน้าจอมือถือก่อน แล้วขยายเป็น Tablet/Desktop
- ใช้พื้นที่ว่างอย่างเหมาะสม ไม่อัดแน่น
- การ์ดมุมโค้งขนาดพอดี เงาบางหรือไม่มีเงาหนัก
- ปุ่มหลักขนาดใหญ่พอกดด้วยนิ้วโป้ง
- แสดงยอดเงินและสถานะให้เห็นชัด
- ใช้ภาษาที่เข้าใจง่าย หลีกเลี่ยงศัพท์บัญชีโดยไม่จำเป็น
- ทุกหน้าต้องมี Loading, Empty, Error และ Success state
- รองรับภาษาไทยเป็นหลัก และเตรียมระบบแปลภาษาอังกฤษ
- ใช้ฟอนต์ **Anuphan** หรือ **Sarabun** โดยเลือกหนึ่งชุดให้สม่ำเสมอ

### 3.2 Color Tokens

ใช้ธีมสีชมพูอ่อนแบบอบอุ่น ไม่ใช้ชมพูสะท้อนแสงหรือสีหวานจัด

| Token | สี | การใช้งาน |
|---|---|---|
| Primary | `#D96C91` | ปุ่มหลัก ลิงก์ และจุดเน้น |
| Primary Hover | `#C85B80` | Hover / Active |
| Primary Soft | `#FBE8EF` | พื้นหลังการ์ดหรือ Highlight |
| Background | `#FFF9FA` | พื้นหลังหลัก |
| Surface | `#FFFFFF` | Card / Dialog |
| Text Primary | `#382D32` | ข้อความหลัก |
| Text Secondary | `#82747A` | ข้อความรอง |
| Border | `#F0E4E8` | เส้นขอบ |
| Success | `#39866A` | เงินเข้า / สำเร็จ |
| Danger | `#C65C64` | เงินออก / ข้อผิดพลาด |
| Warning | `#C18A43` | รอตรวจสอบ / เตือน |
| Info | `#6687A8` | ข้อมูลทั่วไป |

ข้อกำหนด:
- สีชมพูเป็นสีแบรนด์ ไม่ใช้แทนความหมายเงินเข้า/เงินออก
- เงินเข้าใช้สี Success และเงินออกใช้สี Danger อย่างสม่ำเสมอ
- ต้องตรวจสอบ Contrast ให้ข้อความอ่านง่ายตาม WCAG 2.1 AA เท่าที่ทำได้
- ห้ามใช้สีชมพูเป็นพื้นหลังเข้มหลังข้อความสีอ่อนในพื้นที่ที่อ่านยาว

### 3.3 Mobile Navigation

บนมือถือใช้ Bottom Navigation ไม่เกิน 5 รายการ:
1. หน้าหลัก
2. กองกลาง
3. เพิ่มรายการ (ปุ่มเด่นตรงกลางได้)
4. กิจกรรม
5. โปรไฟล์

เมนูย่อยและหน้าจัดการองค์กรอยู่ในหน้าเมนู/โปรไฟล์ตามความเหมาะสม

บน Desktop ใช้ Sidebar แบบยุบ/ขยายได้

### 3.4 Dashboard Mobile

หน้า Dashboard ต้องแสดง:
- คำทักทายและชื่อผู้ใช้
- กองกลางที่ใช้งานล่าสุด
- ยอดเงินคงเหลือของกองกลางที่เลือก
- สรุปเงินเข้าและเงินออกในช่วงเวลาที่เลือก
- รายการเคลื่อนไหวล่าสุด
- รายการที่รออนุมัติ (เฉพาะผู้มีสิทธิ์)
- ปุ่มสร้างกองกลางหรือเพิ่มรายการตามสิทธิ์

ห้ามแสดงยอดรวมจากหลายกองทุนเป็นยอดเงินเดียวโดยไม่มีคำอธิบาย เพราะอาจทำให้เข้าใจว่าเป็นเงินก้อนเดียวกัน

---

## 4. โมดูลและฟังก์ชันระบบ

### 4.1 Authentication & User Profile

- สมัครด้วยอีเมลและรหัสผ่าน
- เข้าสู่ระบบ / ออกจากระบบ
- ยืนยันอีเมล
- ลืมรหัสผ่าน / ตั้งรหัสผ่านใหม่
- โปรไฟล์ ชื่อที่แสดง รูปโปรไฟล์ เบอร์โทร (ไม่บังคับ)
- รองรับ Session ที่ปลอดภัย
- เตรียมรองรับ MFA ในระยะถัดไป
- ผู้ใช้หนึ่งคนเป็นสมาชิกได้หลายกลุ่มและหลายองค์กร

### 4.2 Organization & Group Management

- สร้างกลุ่มส่วนตัวหรือองค์กร
- แก้ไขชื่อ รายละเอียด รูปภาพ และสถานะ
- สร้างแผนกภายในองค์กร
- เชิญสมาชิกผ่านลิงก์หรือรหัสเชิญ
- ยกเลิกคำเชิญและนำสมาชิกออกตามสิทธิ์
- กำหนดสถานะ Active / Archived
- ข้อมูลแต่ละ Tenant ต้องแยกจากกัน

### 4.3 Fund Management

แต่ละกลุ่มหรือองค์กรสร้างกองทุนได้หลายกองทุน

ข้อมูลกองทุน:
- ชื่อกองทุน
- รหัสกองทุน
- คำอธิบาย
- ประเภท: Trip / Family / Activity / Department / Project / General
- เจ้าของกองทุน
- ผู้จัดการกองทุน
- สกุลเงิน (MVP เริ่มต้น THB)
- ยอดตั้งต้น
- วงเงินหรือเป้าหมาย (ไม่บังคับ)
- วันที่เริ่มต้นและสิ้นสุด (ไม่บังคับ)
- สถานะ Draft / Active / Frozen / Closed / Archived
- โหมด Shared Fund / Shared Expense / Hybrid
- นโยบายอนุมัติ

### 4.4 Membership & Permission

บทบาทเริ่มต้น:
- Platform Admin: ผู้ดูแลแพลตฟอร์ม
- Organization Owner: เจ้าขององค์กร
- Organization Admin: ผู้ดูแลองค์กร
- Fund Owner: เจ้าของกองทุน
- Fund Manager: ผู้จัดการกองทุน
- Approver: ผู้อนุมัติ
- Auditor: ผู้ตรวจสอบ
- Member: สมาชิก
- Viewer: ผู้ดูอย่างเดียว

ข้อกำหนด:
- Role ต้องกำหนดตาม Scope เช่น Platform / Organization / Fund
- สมาชิกอาจมีบทบาทต่างกันในแต่ละกองทุน
- ตรวจสอบสิทธิ์ทุก API ฝั่ง Server
- ห้ามเชื่อค่า role จาก Client โดยตรง
- ผู้สร้างรายการไม่ควรอนุมัติรายการตัวเอง เมื่อกองทุนเปิดใช้ Separation of Duties

### 4.5 Contribution / Money In

รองรับ:
- ผู้จัดการบันทึกเงินเข้าด้วยตนเอง
- สมาชิกส่งคำขอแจ้งโอนพร้อมสลิป
- ผู้จัดการตรวจสอบและยืนยัน
- เงินสมทบตามรอบหรือกำหนดเอง
- เงินตั้งต้นกองทุน
- เงินคืนจากผู้ขาย/การยกเลิกรายการ

สถานะ:
`DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `CONFIRMED`, `REJECTED`, `CANCELLED`

ห้ามนำรายการที่ยังไม่ CONFIRMED ไปนับเป็นยอดเงินที่ยืนยันแล้ว

### 4.6 Expense / Money Out

ข้อมูลรายจ่าย:
- กองทุน
- หมวดค่าใช้จ่าย
- จำนวนเงิน
- วันที่และเวลาเกิดรายการ
- รายละเอียด
- ผู้รับเงิน/ร้านค้า (ไม่บังคับ)
- ผู้จ่ายเงินจริง
- วิธีจ่าย เช่น เงินสด / โอน / บัตร / อื่น ๆ
- ผู้บันทึก
- ไฟล์หลักฐาน
- ผู้อนุมัติและเหตุผล (ถ้ามี)

สถานะ:
`DRAFT`, `SUBMITTED`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `POSTED`, `VOIDED`

กฎ:
- รายการที่ POSTED แล้วห้ามแก้ไขหรือลบโดยตรง
- หากผิดพลาด ให้ทำ Reversal พร้อมเหตุผล แล้วสร้างรายการใหม่
- รายจ่ายที่ต้องอนุมัติยังไม่กระทบยอดเงินที่ใช้ได้จนกว่าจะผ่านขั้นตอนที่กำหนด
- รองรับการบันทึกเงินสด/เงินจริงที่จ่ายไปแล้ว และแยกสถานะการบันทึกกับการอนุมัติให้ชัดเจนตามนโยบายกองทุน

### 4.7 Shared Expense & Settlement

รองรับการแบ่ง:
1. เท่ากันทุกคน
2. ตามสัดส่วน
3. จำนวนเงินกำหนดเอง
4. เฉพาะผู้เข้าร่วมบางคน

ระบบคำนวณ:
- ส่วนแบ่งของสมาชิกแต่ละคน
- ยอดที่สมาชิกสำรองจ่าย
- ยอดที่ต้องชำระคืน
- ยอดสุทธิหลังหักกลบระหว่างสมาชิก

การปัดเศษต้องกำหนดวิธีแน่นอน และผลรวมส่วนแบ่งต้องเท่ากับยอดรายการเสมอ

การชำระคืน:
- สมาชิกแจ้งว่าชำระแล้ว พร้อมหลักฐานได้
- ผู้รับเงินยืนยัน
- สถานะ Pending / Confirmed / Rejected
- การชำระคืนระหว่างสมาชิกไม่ใช่รายรับของกองทุน เว้นแต่เป็นการนำเงินกลับเข้ากองทุนจริง

### 4.8 Approval Workflow

ตั้งค่าได้ต่อกองทุน:
- ไม่ต้องอนุมัติ
- อนุมัติตามวงเงิน
- ต้องอนุมัติทุกรายการ
- ผู้อนุมัติหนึ่งคนหรือหลายคน
- ลำดับอนุมัติ
- ผู้อนุมัติสำรอง

ตัวอย่างวงเงินเป็นค่าเริ่มต้นที่แก้ไขได้:
- 0–1,000 บาท: ผู้จัดการกองทุน
- 1,001–5,000 บาท: ผู้อนุมัติ 1 คน
- มากกว่า 5,000 บาท: ผู้อนุมัติ 2 คน

ต้องเก็บผลการอนุมัติ ผู้ดำเนินการ วันเวลา ความเห็น และเหตุผลปฏิเสธ

### 4.9 Realtime & Notifications

- อัปเดต Dashboard และรายการเมื่อมีข้อมูลใหม่
- แจ้งเตือนรายการเงินเข้า/ออก
- แจ้งเตือนคำขออนุมัติ
- แจ้งผลอนุมัติ/ปฏิเสธ
- แจ้งเตือนยอดเงินต่ำกว่ากำหนด
- แจ้งเตือนคำเชิญเข้ากลุ่ม
- มี Notification Center ในแอป

Realtime เป็นเพียงการแจ้งให้ Client ดึงข้อมูลล่าสุด ไม่ใช่แหล่งความจริงของยอดเงิน ทุกยอดต้องอ่านจากข้อมูลที่ยืนยันแล้วใน Database

### 4.10 Reports & Closing

รายงาน:
- สรุปเงินเข้า
- สรุปเงินออก
- ยอดคงเหลือ
- รายงานแยกหมวด
- รายงานแยกสมาชิก
- รายงานตามช่วงเวลา
- รายงานรายการรออนุมัติ
- รายงานการหารค่าใช้จ่ายและยอดค้างชำระ
- ส่งออก CSV / Excel / PDF (ทำตามลำดับ MVP)

ปิดกองทุน:
1. ตรวจรายการรออนุมัติ
2. ตรวจรายการเงินเข้า/ออก
3. ตรวจยอดสำรองจ่ายและยอดค้างชำระ
4. กระทบยอดเงินคงเหลือกับเงินจริง
5. บันทึกยอดปิด
6. สร้างรายงานปิดกองทุน
7. เปลี่ยนสถานะเป็น Closed

---

## 5. Financial Ledger — ข้อกำหนดสำคัญที่สุด

ห้ามออกแบบระบบให้ผู้ใช้แก้ไข `funds.balance` โดยตรง

ใช้ Double-entry Ledger หรือบัญชีรายการคู่:
- ทุก Journal Entry ต้องมีอย่างน้อย 2 บรรทัด
- ผลรวม Debit ต้องเท่ากับ Credit
- ใช้ `NUMERIC(18,2)` หรือชนิด Decimal สำหรับจำนวนเงิน ห้ามใช้ Float/Double
- เก็บ Currency ทุกบรรทัด
- Journal ที่ Posted แล้วแก้ไขไม่ได้
- แก้ไขด้วย Reversal และรายการใหม่
- สร้างรายการและ Post ภายใน Database Transaction
- ใช้ Idempotency Key ป้องกันการส่งคำขอซ้ำ
- ใช้เลขอ้างอิงธุรกรรมที่ไม่ซ้ำ
- เก็บ `created_by`, `posted_by`, `posted_at`
- แยกเงินในกองทุนออกจากยอดหนี้ระหว่างสมาชิก
- ยอดคงเหลือคำนวณจาก Ledger หรือ Materialized Summary ที่ตรวจสอบย้อนกลับได้

ตัวอย่าง:
- เงินสมทบ 10,000 บาท: Debit เงินสด/เงินในบัญชี 10,000; Credit เงินสมทบ 10,000
- จ่ายค่าอาหาร 1,000 บาท: Debit ค่าอาหาร 1,000; Credit เงินสด/เงินในบัญชี 1,000

**ข้อควรระวัง:** ยอด Ledger เป็นยอดตามข้อมูลที่ผู้ใช้บันทึก ไม่ได้ยืนยันยอดธนาคารจริงโดยอัตโนมัติ ต้องมีขั้นตอน Reconciliation กับบัญชีเงินจริง

---

## 6. Database Design — Neon PostgreSQL

ใช้ Neon PostgreSQL และ Drizzle ORM

### 6.1 ตารางหลัก

| Table | หน้าที่ |
|---|---|
| `users` | บัญชีผู้ใช้ |
| `user_profiles` | โปรไฟล์ |
| `organizations` | องค์กร/กลุ่ม |
| `departments` | แผนก |
| `organization_members` | สมาชิกองค์กร |
| `invitations` | คำเชิญ |
| `roles` | บทบาท |
| `permissions` | สิทธิ์ |
| `role_permissions` | ความสัมพันธ์บทบาทกับสิทธิ์ |
| `funds` | กองทุน |
| `fund_members` | สมาชิกกองทุน |
| `fund_policies` | นโยบายและวงเงิน |
| `fund_accounts` | บัญชีทางบัญชีของกองทุน |
| `contributions` | รายการนำเงินเข้า |
| `expenses` | รายจ่าย |
| `expense_categories` | หมวดรายจ่าย |
| `transactions` | เอกสารธุรกรรมต้นทาง |
| `journal_entries` | สมุดรายวัน |
| `journal_lines` | บรรทัดเดบิต/เครดิต |
| `approvals` | ผลการอนุมัติ |
| `expense_shares` | ส่วนแบ่งรายสมาชิก |
| `settlements` | การเคลียร์ยอด |
| `attachments` | ไฟล์หลักฐาน |
| `notifications` | การแจ้งเตือน |
| `audit_logs` | ประวัติการกระทำ |
| `fund_closings` | การปิดกองทุน |
| `idempotency_keys` | ป้องกันคำขอซ้ำ |

### 6.2 Multi-tenant Rules

- ตารางข้อมูลธุรกิจทุกตารางต้องมี `organization_id` เมื่อเกี่ยวข้องกับองค์กร
- ตารางที่เป็นของกองทุนต้องมี `fund_id`
- ทุก Query ต้องตรวจ Tenant Scope
- ใช้ Foreign Key และ Composite Constraints ป้องกันการอ้างอิงข้ามองค์กร
- ห้ามเชื่อ `organization_id` หรือ `fund_id` จาก Client โดยไม่ตรวจสิทธิ์
- พิจารณา PostgreSQL Row-Level Security เพิ่มเป็นชั้นป้องกัน
- การทดสอบต้องมีกรณีผู้ใช้จากองค์กร A พยายามอ่าน/แก้ไขข้อมูลองค์กร B

### 6.3 Data Integrity

- Primary Key ใช้ UUID
- จำนวนเงินใช้ `NUMERIC(18,2)`
- วันที่เวลาเก็บเป็น `TIMESTAMPTZ` และแสดงตาม Timezone ผู้ใช้ (ค่าเริ่มต้น `Asia/Bangkok`)
- ใช้ Foreign Key, Unique Constraint และ Check Constraint
- ใช้ Soft Delete เฉพาะข้อมูลที่อนุญาตให้ยกเลิกได้ ห้าม Soft Delete Journal ที่ Posted
- มี Migration ทุกครั้งที่เปลี่ยน Schema
- ห้ามแก้ Schema Production ด้วยมือโดยไม่มี Migration

---

## 7. Technology Stack & Architecture

### 7.1 Stack

| Layer | Technology |
|---|---|
| Framework | Next.js (App Router) |
| Language | TypeScript |
| UI | Tailwind CSS + shadcn/ui หรือชุด Component ที่กำหนดร่วมกัน |
| Form | React Hook Form + Zod |
| Database | Neon PostgreSQL |
| ORM | Drizzle ORM |
| Hosting | Vercel |
| Authentication | Auth.js หรือผู้ให้บริการที่เลือกและตั้งค่าอย่างปลอดภัย |
| File Storage | Vercel Blob แบบ Private Access |
| Realtime | Ably หรือ Supabase Realtime (เลือกหนึ่งหลังตรวจสอบข้อจำกัดและค่าใช้จ่าย) |
| PWA | Web App Manifest + Service Worker |
| Testing | Vitest + Playwright |
| Monitoring | Vercel Logs และ Error Monitoring |

อย่าติดตั้งหลาย Library ที่ทำหน้าที่ซ้ำกันโดยไม่มีเหตุผล

### 7.2 Architecture

เริ่มด้วย **Modular Monolith** ไม่ใช้ Microservices ใน MVP

ขอบเขตโมดูล:
- auth
- users
- organizations
- memberships
- funds
- contributions
- expenses
- ledger
- approvals
- settlements
- notifications
- reports
- audit

Business Logic ต้องอยู่ใน Service Layer ไม่กระจายไว้ใน React Component หรือ API Route

### 7.3 Vercel Deployment

- เชื่อม GitHub Repository กับ Vercel
- Production Branch ใช้ `main`
- Pull Request สร้าง Preview Deployment
- Development ใช้ Local Environment
- ตั้ง Environment Variables แยก Development / Preview / Production
- ห้าม Commit `.env` หรือ Secret ลง Git
- ใช้ Neon Branch แยก Development/Preview/Production ตามความเหมาะสม
- ใช้ Connection Pooling สำหรับ Runtime ที่มีการเชื่อมต่อพร้อมกันจำนวนมาก
- ใช้ Direct Connection สำหรับ Migration ตามคำแนะนำของ Neon/Drizzle
- ห้ามพึ่ง Background Process ที่รันค้างบน Serverless Function
- งานเบื้องหลังใช้ Queue หรือบริการ Scheduler ที่เหมาะสมเมื่อจำเป็น
- ตั้งค่า Backup/Restore และทดสอบการกู้คืนข้อมูล

---

## 8. PWA Requirements — Mobile First

MVP ต้องเป็น Responsive Web App ที่ติดตั้งเป็น PWA ได้

### 8.1 Requirements

- เปิดใช้งานบน iOS Safari และ Android Chrome
- Add to Home Screen
- Web App Manifest
- App Icon และ Splash/Theme Color
- Responsive Layout
- Touch Target อย่างน้อยประมาณ 44x44 px
- Bottom Navigation บนมือถือ
- รองรับ Safe Area ของ iPhone
- ฟอร์มกรอกจำนวนเงินใช้งานง่าย
- แนบรูปจากกล้องหรือคลังภาพได้
- แสดงสถานะการเชื่อมต่อและการบันทึก
- ไม่เก็บข้อมูลการเงินที่ยังไม่ยืนยันไว้ใน Cache แบบเปิดเผย

### 8.2 Offline Policy

MVP อนุญาตให้อ่านเฉพาะข้อมูลที่ Cache อย่างปลอดภัยได้ตามความเหมาะสม แต่:
- ห้าม Post รายการเงินเข้า/ออกแบบ Offline โดยไม่มีการยืนยันจาก Server
- ห้ามแสดงยอดเงิน Offline เป็นยอดล่าสุดโดยไม่แจ้งว่าเป็นข้อมูลเก่า
- หากมี Draft Offline ต้องแสดงสถานะ “ยังไม่ส่งขึ้นระบบ”
- เมื่อกลับมา Online ต้องให้ผู้ใช้ตรวจสอบก่อนส่งรายการทางการเงิน

### 8.3 Future Native App

ยังไม่พัฒนา Native App ใน Phase นี้ แต่ต้อง:
- ออกแบบ API ให้ Client อื่นใช้ได้
- แยก Business Logic จาก UI
- ใช้ Authentication และ Permission ที่ไม่ผูกกับ Browser
- รองรับ API Versioning เมื่อจำเป็น
- เตรียม Push Notification Integration
- ไม่ผูกข้อมูลสำคัญไว้ใน Local Storage อย่างเดียว

---

## 9. Security & Privacy

- ใช้ HTTPS เท่านั้น
- เก็บรหัสผ่านด้วย Password Hashing ที่เหมาะสม หากระบบ Auth จัดการเอง
- ใช้ Secure, HttpOnly, SameSite Cookie
- ป้องกัน CSRF ตามรูปแบบ Authentication
- Validate Input ฝั่ง Server ด้วย Zod
- ตรวจ Authorization ทุก Request
- Rate Limit จุดเสี่ยง เช่น Login, Invite, Upload
- จำกัดชนิดและขนาดไฟล์ Upload
- ตรวจ MIME Type จากเนื้อหาไฟล์ ไม่เชื่อชื่อไฟล์
- ไฟล์ใบเสร็จต้องเข้าถึงได้เฉพาะผู้มีสิทธิ์
- ไม่เปิด Public URL สำหรับหลักฐานทางการเงิน
- ไม่ Log Password, Token, Session หรือข้อมูลลับ
- Audit การเข้าสู่ระบบ การเปลี่ยนสิทธิ์ การอนุมัติ และธุรกรรม
- มีนโยบาย Privacy และการลบบัญชี/ส่งออกข้อมูลตามข้อกำหนดที่เกี่ยวข้อง
- ทดสอบ Tenant Isolation และ IDOR

---

## 10. Audit Log

บันทึกอย่างน้อย:
- ผู้กระทำ
- องค์กรและกองทุน
- ประเภทการกระทำ
- Entity Type / Entity ID
- ค่าเดิมและค่าใหม่เฉพาะข้อมูลที่เหมาะสม
- เหตุผล
- IP และ User Agent ตามความจำเป็นและนโยบายความเป็นส่วนตัว
- วันเวลา

Audit Log ต้องแก้ไขหรือลบจากหน้าจอผู้ใช้ไม่ได้

---

## 11. Information Architecture / Routes

ตัวอย่าง Route Structure:

```text
/
├── /login
├── /register
├── /forgot-password
├── /dashboard
├── /groups
│   ├── /new
│   └── /[groupId]
├── /organizations
│   ├── /new
│   └── /[organizationId]
│       ├── /overview
│       ├── /departments
│       ├── /members
│       └── /settings
├── /funds
│   ├── /new
│   └── /[fundId]
│       ├── /overview
│       ├── /transactions
│       ├── /members
│       ├── /approvals
│       ├── /settlements
│       ├── /reports
│       └── /settings
├── /notifications
├── /profile
└── /admin
```

ทุก Route ต้องตรวจ Authentication และ Authorization ฝั่ง Server

---

## 12. MVP Screens

ต้องพัฒนาหน้าจอขั้นต่ำดังนี้:

1. Login
2. Register
3. Forgot Password
4. Onboarding / สร้างกลุ่มแรก
5. Dashboard
6. รายการกลุ่มและองค์กร
7. รายละเอียดกลุ่ม/องค์กร
8. รายชื่อสมาชิกและเชิญสมาชิก
9. รายการกองทุน
10. สร้าง/แก้ไขกองทุน
11. Fund Dashboard
12. เงินเข้า
13. แจ้งโอน/ยืนยันเงินเข้า
14. เพิ่มรายจ่าย
15. รายละเอียดธุรกรรม
16. แนบหลักฐาน
17. รายการรออนุมัติ
18. Shared Expense และ Settlement
19. รายงาน
20. Audit Log (เฉพาะสิทธิ์)
21. ตั้งค่าผู้ใช้และองค์กร

ทุกหน้าต้องมี Mobile Layout จริง ไม่ใช่เพียงย่อ Desktop ลงมา

---

## 13. Acceptance Criteria

### Authentication
- สมัครและเข้าสู่ระบบได้
- ผู้ไม่ Login เข้าหน้าข้อมูลส่วนตัวไม่ได้
- ผู้ใช้เข้าถึงเฉพาะกลุ่ม/องค์กรที่เป็นสมาชิก

### Organization & Fund
- สร้างกลุ่มและองค์กรได้
- สร้างกองทุนหลายกองทุนได้
- เชิญสมาชิกและกำหนดบทบาทได้
- ผู้ใช้ที่ไม่มีสิทธิ์จัดการไม่สามารถแก้ไขกองทุนได้

### Money In / Money Out
- บันทึกเงินเข้าและเงินออกได้
- แนบหลักฐานได้
- รายการที่ยังไม่ยืนยันไม่รวมในยอดยืนยัน
- รายการ Posted แก้ไขหรือลบตรง ๆ ไม่ได้
- Reversal ต้องมีเหตุผลและอ้างอิงรายการเดิม

### Ledger
- ทุก Journal Entry สมดุล Debit/Credit
- จำนวนเงินใช้ Decimal
- ป้องกันการ Post ซ้ำ
- การ Post ต้อง Atomic
- ยอดคงเหลือตรงกับ Ledger

### Approval
- ระบบทำตาม Policy ของกองทุน
- ผู้ไม่มีสิทธิ์อนุมัติไม่ได้
- บันทึกประวัติการอนุมัติครบถ้วน

### Shared Expense
- รองรับหารเท่ากัน สัดส่วน และกำหนดเอง
- ยอดส่วนแบ่งรวมตรงกับยอดรายจ่าย
- Settlement คำนวณยอดสุทธิถูกต้อง

### Mobile / PWA
- ใช้งานได้บนจอมือถือขนาดเล็ก
- ปุ่มและฟอร์มกดง่าย
- ติดตั้ง PWA ได้
- ไม่มี Horizontal Overflow ในหน้าหลัก
- สถานะข้อมูลเก่า/Offline ชัดเจน

### Security
- ทดสอบ Cross-tenant Access
- ทดสอบ IDOR
- ทดสอบ Role Permission
- ไฟล์หลักฐานไม่เปิดสาธารณะ
- ไม่มี Secret ใน Repository

---

## 14. Development Phases

### Phase 0 — Foundation
- ตั้ง Git Repository
- ตั้ง Next.js + TypeScript
- ตั้ง Design System สีชมพู
- เชื่อม Vercel
- สร้าง Neon Database
- ตั้ง Drizzle ORM และ Migration
- ตั้ง Authentication
- ตั้ง Error Handling และ Logging

**Deliverable:** โครงการเริ่มต้น Deploy Preview/Production ได้ และเชื่อม Database สำเร็จ

### Phase 1 — Group & Fund
- User Profile
- Group / Organization
- Membership / Invitation
- Role / Permission
- Fund Management
- Mobile Dashboard

**Deliverable:** สร้างกลุ่ม เชิญสมาชิก และสร้างกองทุนได้

### Phase 2 — Financial Core
- Contribution
- Expense
- Ledger
- Attachment
- Transaction History
- Balance Summary

**Deliverable:** บันทึกเงินเข้า/ออกและตรวจสอบยอดได้อย่างถูกต้อง

### Phase 3 — Shared Expense & Approval
- Expense Split
- Settlement
- Approval Policy
- Approval Workflow
- Notifications

**Deliverable:** หารค่าใช้จ่ายและอนุมัติรายการได้

### Phase 4 — Reports & PWA
- Reports
- Export
- Fund Closing
- PWA Installation
- Mobile UX Polish
- Security Hardening

**Deliverable:** MVP พร้อม Pilot Test กับกลุ่มผู้ใช้จริง

### Phase 5 — Native Mobile App (Future)
- ประเมิน React Native หรือ Expo
- ใช้ API และ Backend เดิม
- Push Notifications
- Biometric Authentication ตามความเหมาะสม
- App Store / Google Play Release

---

## 15. Test Plan

ต้องมี Automated Tests สำหรับ:
- Unit Test: การคำนวณยอดเงินและส่วนแบ่ง
- Integration Test: Ledger Posting / Reversal / Approval
- Authorization Test: Role และ Tenant Isolation
- API Test: Validation / Error / Idempotency
- E2E Test: สร้างกลุ่ม → เชิญสมาชิก → รับเงิน → จ่ายเงิน → ดูยอดคงเหลือ → ปิดกองทุน
- Responsive Test: Mobile / Tablet / Desktop
- PWA Test: Manifest / Installability / Offline State

ห้ามถือว่า MVP เสร็จเพียงเพราะหน้า UI แสดงผลได้ ต้องทดสอบข้อมูลจริงใน Database และ Permission ด้วย

---

## 16. Instructions for Antigravity / Coding Agent

ให้ปฏิบัติตามกติกานี้อย่างเคร่งครัด:

1. อ่านเอกสารนี้ทั้งหมดก่อนเริ่มเขียนโค้ด
2. ใช้เอกสารนี้เป็น SSOT หากมีข้อขัดแย้ง ให้หยุดและแจ้ง ไม่เดาเอง
3. ห้ามสร้าง API, ตาราง, สถานะ หรือ Business Rule ที่ขัดกับเอกสาร
4. ก่อนพัฒนาแต่ละ Phase ให้จัดทำ Implementation Plan และรายการไฟล์ที่จะสร้าง/แก้ไข
5. พัฒนาเป็น Phase ไม่ทำทุกอย่างรวดเดียว
6. ใช้ TypeScript แบบเข้มงวด หลีกเลี่ยง `any`
7. แยก UI, Service, Data Access และ Validation
8. ทุกการเปลี่ยน Database ต้องมี Drizzle Migration
9. ห้ามแก้ยอดเงินด้วยการ Update ตัวเลข Balance โดยตรง
10. ธุรกรรมการเงินต้องใช้ Database Transaction และ Idempotency
11. ทุก API ต้องตรวจ Authentication, Tenant Scope และ Permission
12. ทุกหน้าต้องออกแบบ Mobile-first และใช้ Design Tokens ในเอกสารนี้
13. ห้ามใช้ข้อมูล Mock เป็นข้อมูลจริงใน Production
14. หากยังไม่มี Credential ของบริการ ให้สร้าง `.env.example` และแจ้งผู้ใช้ ห้ามเดา Secret
15. ห้าม Commit `.env`, API Key หรือ Credential
16. หลังจบแต่ละ Phase ให้รัน Lint, Typecheck, Unit Test และ E2E ที่เกี่ยวข้อง
17. รายงานผลทดสอบ ข้อจำกัด และงานที่ยังไม่เสร็จอย่างตรงไปตรงมา
18. อย่าพัฒนา Native App ใน MVP

### Required Deliverables

- Source Code
- `README.md`
- `.env.example`
- Drizzle Schema และ Migrations
- API Documentation
- ER Diagram
- Permission Matrix
- Test Reports
- Deployment Guide สำหรับ Vercel + Neon
- Seed Script สำหรับ Development เท่านั้น
- `CHANGELOG.md`

### เริ่มต้นการทำงาน

เริ่มจาก Phase 0 เท่านั้น:
1. ตรวจสอบ Repository ปัจจุบัน
2. สรุป Implementation Plan
3. สร้างโครงสร้างโปรเจกต์
4. ตั้ง Design System สีชมพูแบบอบอุ่นและ Mobile-first
5. เชื่อม Neon ผ่าน Environment Variables
6. สร้าง Migration แรก
7. Deploy Preview บน Vercel
8. ทดสอบและรายงานผล

เมื่อ Phase 0 ผ่านเกณฑ์แล้ว จึงเสนอแผน Phase 1 เพื่อรอการยืนยันก่อนดำเนินการต่อ

---

## 17. Product Principles

1. **Transparency:** สมาชิกเห็นรายการและยอดตามสิทธิ์อย่างโปร่งใส
2. **Accuracy:** ยอดเงินต้องคำนวณจากธุรกรรมที่ยืนยันแล้ว
3. **Accountability:** ทุกการกระทำสำคัญตรวจสอบย้อนหลังได้
4. **Simplicity:** ใช้งานง่าย โดยเฉพาะบนมือถือ
5. **Privacy:** ข้อมูลของแต่ละกลุ่มและองค์กรต้องแยกจากกัน
6. **Extensibility:** เตรียม API และ Architecture ให้ต่อยอด Native App ได้
7. **Trust:** ไม่มีการแก้ไขหรือลบประวัติการเงินที่ยืนยันแล้วโดยไร้ร่องรอย

**End of Specification — KongKlang**
