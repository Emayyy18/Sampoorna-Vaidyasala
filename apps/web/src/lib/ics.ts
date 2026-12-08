export function downloadAppointmentIcs(params: {
  referenceCode: string;
  title: string;
  description: string;
  location: string;
  startIso: string;
  endIso: string;
}) {
  const formatUtc = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sampoorna Vaidyasala//Clinic Booking//EN",
    "BEGIN:VEVENT",
    `UID:${params.referenceCode}@sampoornavaidyasala.in`,
    `DTSTAMP:${formatUtc(new Date().toISOString())}`,
    `DTSTART:${formatUtc(params.startIso)}`,
    `DTEND:${formatUtc(params.endIso)}`,
    `SUMMARY:${params.title}`,
    `DESCRIPTION:${params.description.replace(/\n/g, "\\n")}`,
    `LOCATION:${params.location}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${params.referenceCode}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
