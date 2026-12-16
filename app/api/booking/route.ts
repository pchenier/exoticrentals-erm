import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

const OPENPHONE_API_KEY = process.env.OPENPHONE_API_KEY || '';
const ERM_PHONE = '+14388094417';
const ERM_NUMBER_ID = process.env.OPENPHONE_NUMBER_ID || 'PND9VDWaez';

// Auto-text sent to the CLIENT right after an online booking request
// (wording from pan, 2026-12-16). Booking is validated manually, so this
// only says the request was received. Edit the wording here.
function clientConfirmationText(firstName: string) {
  const hi = firstName ? `Bonjour ${firstName}, ` : 'Bonjour, ';
  return [
    `Exotic Rentals Montréal: ${hi}notre équipe a bien reçu votre demande. Pourriez-vous s'il vous plaît nous envoyer une photo de votre permis de conduire?`,
    '',
    `Hi${firstName ? ` ${firstName}` : ''}, our team has received your request. Could you please send us a photo of your driver's licence?`,
  ].join('\n');
}

// Second auto-text: rental rules (wording from pan, 2026-12-16).
function clientRulesText() {
  return [
    'Pour ce qui est des règles :',
    '• 18 ans minimum, permis de conduire complet et valide obligatoire',
    '• Normalement 200 km autorisés par jour',
    '• Location et dépôt payables en argent comptant, carte de crédit/débit ou crypto',
    '• Interdit de fumer ou vapoter dans la voiture',
    '• Pas de piste, pas de vitesse excessive, pas de course',
    '',
    'Rules: 18+ with a valid full driver\'s licence. Normally 200 km/day included. Rental and deposit can be paid by cash, credit/debit card or crypto. No smoking or vaping in the car. No track, excessive speeding or racing.',
  ].join('\n');
}

async function sendSms(to: string, content: string): Promise<string> {
  try {
    const res = await fetch('https://api.openphone.com/v1/messages', {
      method: 'POST',
      headers: { 'Authorization': OPENPHONE_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumberId: ERM_NUMBER_ID, from: ERM_PHONE, to: [to], content }),
    });
    if (!res.ok) {
      console.error('Client SMS failed:', res.status, await res.text());
      return `failed: HTTP ${res.status}`;
    }
    return 'sent';
  } catch (err: unknown) {
    console.error('Client SMS error:', err instanceof Error ? err.message : String(err));
    return 'failed: network';
  }
}

// Normalize a phone typed in the form to E.164 (+1XXXXXXXXXX for North America).
function toE164(raw: string): string | null {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (trimmed.startsWith('+') && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

async function sendClientConfirmation(name: string, phone: string): Promise<string> {
  const to = toE164(phone);
  if (!to || to === ERM_PHONE) return 'skipped: bad phone';
  const firstName = name.trim().split(/\s+/)[0] || '';
  const first = await sendSms(to, clientConfirmationText(firstName));
  if (first !== 'sent') return first;
  const second = await sendSms(to, clientRulesText());
  return second === 'sent' ? 'sent' : `rules ${second}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, phone, email, vehicle, startDate, endDate, estimate, message } = body as {
      name?: string; phone?: string; email?: string; vehicle?: string;
      startDate?: string; endDate?: string; estimate?: string; message?: string;
    };

    if (!name || !phone || !startDate || !endDate) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const lines = [
      '🏁 ERM BOOKING REQUEST',
      '',
      `Name: ${name}`,
      `Phone: ${phone}`,
      email ? `Email: ${email}` : '',
      '',
      `Vehicle: ${vehicle || 'Not specified'}`,
      `Pickup: ${startDate}`,
      `Return: ${endDate}`,
      estimate ? `Estimate: $${estimate}` : '',
      message ? `Notes: ${message}` : '',
    ].filter(Boolean);

    const content = lines.join('\n');

    // PERSIST FIRST (2026-09-26): every booking lands in booking_requests
    // BEFORE the SMS is attempted. The June outage (empty API key → silent
    // 502, zero trace) must never lose a lead again — even a total OpenPhone
    // failure leaves the request readable in the admin Bookings tab.
    let savedId: string | null = null;
    try {
      const { rows } = await sql`
        INSERT INTO booking_requests (name, phone, email, vehicle, start_date, end_date, estimate, message, sms_status)
        VALUES (${name}, ${phone}, ${email ?? null}, ${vehicle ?? null}, ${startDate}, ${endDate}, ${estimate ?? null}, ${message ?? null}, 'pending')
        RETURNING id
      `;
      savedId = rows[0]?.id ?? null;
    } catch (dbErr: unknown) {
      const dbMessage = dbErr instanceof Error ? dbErr.message : String(dbErr);
      console.error('Booking DB persist failed (SMS continues):', dbMessage);
    }

    if (!OPENPHONE_API_KEY) {
      console.error('OPENPHONE_API_KEY not set — booking saved to DB only');
      if (savedId) {
        try {
          await sql`UPDATE booking_requests SET sms_status = 'failed', sms_error = 'no api key' WHERE id = ${savedId}`;
        } catch { /* best-effort */ }
      }
      // The request IS saved — do not make the guest see an error.
      return NextResponse.json({ success: true, persisted: !!savedId, sms: false });
    }

    const res = await fetch('https://api.openphone.com/v1/messages', {
      method: 'POST',
      headers: {
        'Authorization': OPENPHONE_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phoneNumberId: ERM_NUMBER_ID,
        from: ERM_PHONE,
        to: [ERM_PHONE],
        content,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('OpenPhone API error:', res.status, errText);
      if (savedId) {
        try {
          await sql`UPDATE booking_requests SET sms_status = 'failed', sms_error = ${`HTTP ${res.status}`} WHERE id = ${savedId}`;
        } catch { /* best-effort */ }
      }
      // Saved in DB → the guest's request is not lost; still report success
      // so the guest is never blocked, the admin sees it in Bookings.
      return NextResponse.json({ success: true, persisted: !!savedId, sms: false });
    }

    const data = await res.json();

    // Auto-text to the client: request received + ask for driver's licence.
    const clientSms = await sendClientConfirmation(name, phone);

    if (savedId) {
      try {
        await sql`UPDATE booking_requests SET sms_status = 'sent' WHERE id = ${savedId}`;
      } catch { /* best-effort */ }
    }
    return NextResponse.json({ success: true, messageId: data?.data?.id, persisted: !!savedId, sms: true, clientSms });
  } catch (e: any) {
    console.error('Booking API error:', e.message);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}