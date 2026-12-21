// Where Time & Payroll's data lives. This key is the project's public key: it identifies the project and unlocks nothing by itself.
// Every read and write is checked in the database against the signed-in person and the Time and Payroll staff list.
window.TP.SUPA = {
  url: 'https://tjgrtrazyepvbcmmdhet.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRqZ3J0cmF6eWVwdmJjbW1kaGV0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIzNTM0MTEsImV4cCI6MjA4NzkyOTQxMX0.0nYnlrLC3pfDPpcQ9k5XsAMU8fu-ZhV543W8TMAoiUU'
};
window.TP.NOTICE = '2026-12-21'; // version of the tracking notice people agree to
