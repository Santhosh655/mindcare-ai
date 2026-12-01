// Verified against Government of India sources (Dec 2026). Re-verify before a demo. NEVER invent numbers.
const HELPLINES = {
  IN: {
    label: 'India',
    emergency: { name: 'Emergency (police / ambulance / fire)', number: '112', tel: '112' },
    lines: [
      { name: 'Tele-MANAS (free, 24x7, many languages)', number: '14416 or 1800-891-4416', tel: '14416' },
      { name: 'KIRAN mental health helpline', number: '1800-599-0019', tel: '18005990019', note: 'May redirect to Tele-MANAS.' },
      { name: 'NIMHANS, Bengaluru', number: '080-4611-0007', tel: '08046110007' }
    ]
  },
  US: {
    label: 'United States',
    emergency: { name: 'Emergency', number: '911', tel: '911' },
    lines: [
      { name: '988 Suicide & Crisis Lifeline (call or text)', number: '988', tel: '988' }
    ]
  },
  UK: {
    label: 'United Kingdom / Ireland',
    emergency: { name: 'Emergency', number: '999', tel: '999' },
    lines: [
      { name: 'Samaritans (free, 24x7)', number: '116 123', tel: '116123' }
    ]
  },
  OTHER: {
    label: 'Other country',
    emergency: { name: 'Your local emergency number', number: '', tel: '' },
    lines: [],
    directory: 'https://findahelpline.com'
  }
};

const get = (region) => HELPLINES[region] || HELPLINES.IN;

module.exports = { HELPLINES, get };
