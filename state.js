/* ══ CONFIG ══════════════════════════════════════════════════ */
const CODES_DEFAUT = { agent: '', superviseur: '', admin: '', deverrouillage: '4587' };
let CODES = Object.assign({}, CODES_DEFAUT, JSON.parse(localStorage.getItem('mcc_codes') || '{}'));

// Règle calendrier : jour de début du mois (défaut = 15)
let JOUR_DEBUT_MOIS = parseInt(localStorage.getItem('mcc_jour_debut_mois') || '15');
// CLE_DOSSIERS = 'mcc_dossiers' (déclaré plus haut)
const CLE_DOSSIERS = 'mcc_dossiers';
const CLE_GSM = 'mcc_gsm_lignes';
const CLE_MSG = 'mcc_messages';

/* ══ ÉTAT ════════════════════════════════════════════════════ */
let roleActif = null, agentNom = '', loginTab = 'agent';
let dossiers = {}, actifId = null;
let chartH = null, chartP = null;
let audioCtx = null;
let msgType = 'normal';
let msgDernierLu = parseInt(localStorage.getItem('mcc_msg_lu') || '0');
// Date filtrée pour la file d'attente (format YYYY-MM-DD) — heure locale
function _dateLocale() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
let dateFiltre = _dateLocale();
// Date filtrée pour le tableau GSM
let dateFiltreGSM = _dateLocale();
let dateFiltreGSMDebut = '';
let dateFiltreGSMFin   = '';


