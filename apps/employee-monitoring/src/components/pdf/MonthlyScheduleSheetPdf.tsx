/* eslint-disable jsx-a11y/alt-text */
import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import dayjs from 'dayjs';
import GscwdLogo from 'apps/employee-monitoring/public/gscwd-logo.png';

export type MonthlyScheduleSheet = {
  customGroup: { id: string; name: string; description?: string };
  year: number;
  month: number;
  days: Array<{ date: string; day: number; weekday: string }>;
  holidays: Array<{ date: string; name: string; type: string }>;
  schedules: Array<{
    scheduleId: string;
    code: string;
    scheduleName: string;
    scheduleBase: string;
    timeIn: string;
    timeOut: string;
    shift: string;
  }>;
  employees: Array<{
    employeeId: string;
    companyId: string;
    fullName: string;
    positionTitle: string;
    natureOfAppointment: string;
    days: Array<{ date: string; code: string | null; isRestDay: boolean }>;
  }>;
};

type Props = { sheet: MonthlyScheduleSheet; preparedBy?: string };

// long bond paper (8.5 x 13 in), landscape
const PAGE_WIDTH = 936;
const MARGIN = 24;
const NO_W = 18;
const NAME_W = 140;
const POSITION_W = 112;

const styles = StyleSheet.create({
  page: { paddingVertical: 22, paddingHorizontal: MARGIN, fontFamily: 'Helvetica', fontSize: 7, color: '#111' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  logo: { width: 56, height: 56, marginRight: 70 },
  headerText: { alignItems: 'center' },
  republic: { fontSize: 9 },
  agency: { fontSize: 10.5, fontFamily: 'Helvetica-Bold', color: '#1f4e9a' },
  address: { fontSize: 9 },
  title: { fontSize: 11, fontFamily: 'Helvetica-Bold', textAlign: 'center', marginTop: 4 },
  subtitle: { fontSize: 9, textAlign: 'center', marginBottom: 6 },
  row: { flexDirection: 'row' },
  cell: {
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#555',
    paddingVertical: 2,
    paddingHorizontal: 1.5,
    justifyContent: 'center',
  },
  th: { fontFamily: 'Helvetica-Bold', textAlign: 'center', fontSize: 6.5 },
  dayCell: { textAlign: 'center', fontSize: 6.5 },
  weekend: { backgroundColor: '#eef2f7' },
  holiday: { backgroundColor: '#fde68a' },
  rest: { backgroundColor: '#e5e7eb', color: '#555' },
  legend: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { width: '50%', fontSize: 7, marginBottom: 2 },
  signatures: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22, paddingHorizontal: 40 },
  sign: { width: 220, alignItems: 'center' },
  signLine: { borderTopWidth: 0.7, borderColor: '#111', width: '100%', marginTop: 22 },
  footer: {
    position: 'absolute',
    bottom: 10,
    left: MARGIN,
    right: MARGIN,
    fontSize: 6.5,
    color: '#666',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

const time12 = (t?: string) => (t ? dayjs(`2000-01-01 ${t}`).format('h:mm A') : '');

/** GSCWD letterhead, recreated (logo + agency details) */
export const GscwdLetterhead = () => (
  <View style={styles.header} fixed>
    <Image src={GscwdLogo.src} style={styles.logo} />
    <View style={styles.headerText}>
      <Text style={styles.republic}>Republic of the Philippines</Text>
      <Text style={styles.agency}>GENERAL SANTOS CITY WATER DISTRICT</Text>
      <Text style={styles.address}>E. Fernandez St., Brgy. Lagao, General Santos City</Text>
      <Text style={styles.address}>Telephone No.: 552-3824; Telefax No.: 553-4960</Text>
      <Text style={styles.address}>Email Address: gscwaterdistrict@yahoo.com</Text>
    </View>
  </View>
);

const MonthlyScheduleSheetPdf = ({ sheet, preparedBy }: Props) => {
  const dayCount = sheet.days.length;
  const dayW = (PAGE_WIDTH - MARGIN * 2 - NO_W - NAME_W - POSITION_W) / dayCount;
  const holidayDates = new Set(sheet.holidays.map((h) => h.date));
  const monthLabel = dayjs(`${sheet.year}-${String(sheet.month).padStart(2, '0')}-01`).format('MMMM YYYY');

  const dayStyle = (date: string, weekday: string) =>
    holidayDates.has(date) ? styles.holiday : weekday === 'Sat' || weekday === 'Sun' ? styles.weekend : {};

  return (
    <Document title={`${sheet.customGroup.name} - ${monthLabel} Schedule`}>
      <Page size={[612, 936]} orientation="landscape" style={styles.page}>
        <GscwdLetterhead />
        <Text style={styles.title}>MONTHLY WORK SCHEDULE</Text>
        <Text style={styles.subtitle}>
          {sheet.customGroup.name} | {monthLabel}
        </Text>

        {/* table header */}
        <View style={[styles.row, { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: '#555' }]} fixed>
          <View style={[styles.cell, { width: NO_W }]}>
            <Text style={styles.th}>No.</Text>
          </View>
          <View style={[styles.cell, { width: NAME_W }]}>
            <Text style={styles.th}>Name</Text>
          </View>
          <View style={[styles.cell, { width: POSITION_W }]}>
            <Text style={styles.th}>Position</Text>
          </View>
          {sheet.days.map((d) => (
            <View
              key={d.date}
              style={[styles.cell, { width: dayW, paddingHorizontal: 0 }, dayStyle(d.date, d.weekday)]}
            >
              <Text style={styles.th}>{d.day}</Text>
              <Text style={[styles.th, { fontFamily: 'Helvetica', fontSize: 5.5 }]}>{d.weekday.slice(0, 2)}</Text>
            </View>
          ))}
        </View>

        {/* rows */}
        {sheet.employees.length === 0 ? (
          <View style={[styles.cell, { borderLeftWidth: 0.5, paddingVertical: 8 }]}>
            <Text style={{ textAlign: 'center' }}>No active employees in this group.</Text>
          </View>
        ) : (
          sheet.employees.map((e, i) => (
            <View key={e.employeeId} style={[styles.row, { borderLeftWidth: 0.5, borderColor: '#555' }]} wrap={false}>
              <View style={[styles.cell, { width: NO_W }]}>
                <Text style={{ textAlign: 'center' }}>{i + 1}</Text>
              </View>
              <View style={[styles.cell, { width: NAME_W }]}>
                <Text>{e.fullName}</Text>
              </View>
              <View style={[styles.cell, { width: POSITION_W }]}>
                <Text style={{ fontSize: 6 }}>{e.positionTitle}</Text>
              </View>
              {e.days.map((c, idx) => (
                <View
                  key={c.date}
                  style={[
                    styles.cell,
                    { width: dayW, paddingHorizontal: 0 },
                    c.isRestDay ? styles.rest : dayStyle(c.date, sheet.days[idx].weekday),
                  ]}
                >
                  <Text style={styles.dayCell}>{c.code ?? '-'}</Text>
                </View>
              ))}
            </View>
          ))
        )}

        {/* legend */}
        <View style={styles.legend} wrap={false}>
          <Text style={[styles.legendItem, { width: '100%', fontFamily: 'Helvetica-Bold' }]}>Legend</Text>
          {sheet.schedules.map((s) => (
            <Text key={s.scheduleId} style={styles.legendItem}>
              {s.code} - {s.scheduleName} ({time12(s.timeIn)} - {time12(s.timeOut)})
            </Text>
          ))}
          <Text style={styles.legendItem}>RD - Rest day</Text>
          <Text style={styles.legendItem}>- (dash) - No schedule</Text>
          {sheet.holidays.map((h) => (
            <Text key={h.date} style={styles.legendItem}>
              {dayjs(h.date).format('MMM D')} - {h.name} ({h.type} holiday)
            </Text>
          ))}
        </View>

        {/* signatures */}
        <View style={styles.signatures} wrap={false}>
          <View style={styles.sign}>
            <Text style={{ alignSelf: 'flex-start' }}>Prepared by:</Text>
            <View style={styles.signLine} />
            <Text>{preparedBy ?? ''}</Text>
          </View>
          <View style={styles.sign}>
            <Text style={{ alignSelf: 'flex-start' }}>Noted by:</Text>
            <View style={styles.signLine} />
            <Text> </Text>
          </View>
          <View style={styles.sign}>
            <Text style={{ alignSelf: 'flex-start' }}>Approved by:</Text>
            <View style={styles.signLine} />
            <Text> </Text>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text>Printed {dayjs().format('MMM DD, YYYY h:mm A')}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
};

export default MonthlyScheduleSheetPdf;
