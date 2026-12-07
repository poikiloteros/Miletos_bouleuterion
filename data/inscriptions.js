// Diplomatic editions are linked at record level. Greek excerpts and the two
// restorations below were checked against Fredrich's public-domain edition.
import { contextInscriptions } from './context-inscriptions.js';

const PHI = 'https://epigraphy.packhum.org/text/';
const greekDedication = 'Τίμαρχος καὶ Ἡρακλείδης οἱ Ἡρακλείδου ὑπὲρ βασιλέως Ἀντιόχου Ἐπιφανοῦς Ἀπόλλωνι Διδυμεῖ καὶ Ἑστίαι Βουλαίαι καὶ τῶι Δήμωι.';
const dedicationTranslation = 'Timarchos and Herakleides, sons of Herakleides, on behalf of King Antiochos Epiphanes, to Apollo Didymeus, Hestia Boulaia and the People.';

export const inscriptions = [
  {
    id:'milet-1', number:'1', title:'Dedication of the council hall', type:'Building dedication', phase:'both',
    date:'Reign of Antiochos IV, 175–164 BCE', locus:'East architrave of the assembly hall',
    element:'hall-entablature', pdf:92, locator:'pp. 95–97, folding plate to p. 96 and p. 100, no. 1',
    greek:greekDedication, translation:dedicationTranslation, reading:'Restored reading',
    notes:'Fredrich’s restoration assembles 28 numbered fragments. The letter heights differ, approximately 0.19 m for the first part and 0.25 m for the divine names. The edition estimates a run of 24.50 m across the eastern architrave. The drawing lays out this single line in two registers. The model restores the text as a single line of incised lettering.',
    images:['hall-inscription-left','hall-inscription-right'],
    links:[['PHI Greek Inscriptions · Miletos 80',PHI+'252184']],
    engraved:['ΤΙΜΑΡΧΟΣ ΚΑΙ ΗΡΑΚΛΕΙΔΗΣ ΟΙ ΗΡΑΚΛΕΙΔΟΥ ΥΠΕΡ ΒΑΣΙΛΕΩΣ ΑΝΤΙΟΧΟΥ ΕΠΙΦΑΝΟΥΣ ΑΠΟΛΛΩΝΙ ΔΙΔΥΜΕΙ ΚΑΙ ΕΣΤΙΑΙ ΒΟΥΛΑΙΑΙ ΚΑΙ ΤΩΙ ΔΗΜΩΙ'],
  },
  {
    id:'milet-2', number:'2', title:'Dedication of the propylon', type:'Building dedication', phase:'both',
    date:'Reign of Antiochos IV, 175–164 BCE', locus:'Two upper fasciae of the street-facing architrave',
    element:'propylon-entablature', pdf:89, locator:'pp. 68–69 and 96–97, figs. 68 and 98; p. 100, no. 2',
    greek:'Τίμαρχος καὶ Ἡρακλείδης οἱ Ἡρακλείδου ὑπὲρ βασιλέως Ἀντιόχου Ἐπιφανοῦς\nἈπόλλωνι Διδυμεῖ καὶ Ἑστίαι Βουλαίαι καὶ τῶι Δήμωι.',
    translation:dedicationTranslation, reading:'Restored reading with line division',
    notes:'The two larger blocks confirmed the hall formula and supplied the father’s name. A third fragment from the southern front bay is much more damaged. The model follows the two-line arrangement on the two upper fasciae. Letter spacing and stroke depth are approximate.',
    images:['propylon-inscription-blocks','propylon-architrave-profile'],
    links:[['PHI Greek Inscriptions · Miletos 79',PHI+'252183']],
    engraved:['ΤΙΜΑΡΧΟΣ ΚΑΙ ΗΡΑΚΛΕΙΔΗΣ ΟΙ ΗΡΑΚΛΕΙΔΟΥ ΥΠΕΡ ΒΑΣΙΛΕΩΣ ΑΝΤΙΟΧΟΥ ΕΠΙΦΑΝΟΥΣ','ΑΠΟΛΛΩΝΙ ΔΙΔΥΜΕΙ ΚΑΙ ΕΣΤΙΑΙ ΒΟΥΛΑΙΑΙ ΚΑΙ ΤΩΙ ΔΗΜΩΙ'],
  },
  {
    id:'milet-3', number:'3', title:'Edict of a Roman propraetor', type:'Public document', phase:'later',
    date:'56–50 BCE, Fredrich’s dating', locus:'Front of one east anta of the propylon',
    element:'propylon-order', pdf:93, locator:'pp. 101–103, no. 3; p. 65, fig. 60',
    greek:'… ἵνα τε ὑμεῖς πρὸς τὰς ἐν τῇ δ[ιοι]κήσει τῇ ἰδίᾳ πόλεις διαποστείλησθε, ἔν τε τῷ ἐπ[ι]φανεστάτῳ τόπῳ ἐν στυλοπαραστάδι ἐπὶ λίθου λευκοῦ ἐνχαραχθῆναι φροντίσητε …',
    translation:'… so that you send copies to the cities in your own district and see that the words are engraved on white stone on an anta in the most conspicuous place …',
    reading:'Excerpt from the publication clause, lines 46–50',
    notes:'The Greek version of the Roman directive survives in several fragments. The preserved inscription begins 3.384 m and ends 2.204 m above the ancient floor in Fredrich’s reconstruction. The model marker identifies an anta area. See the edition and PHI for the earlier, more fragmentary lines and the parallel at Priene.',
    images:['edict-edition','propylon-antas'],
    links:[['PHI Greek Inscriptions · Miletos 64',PHI+'252170']],
    approximate:true,
  },
  {
    id:'milet-4', number:'4', title:'Gifts and bequests', type:'Lists', phase:'later',
    date:'Early Roman imperial period', locus:'Inner faces of the two east antae',
    element:'propylon-order', pdf:95, locator:'pp. 103–107, no. 4, figs. 99–100',
    greek:'… κληρονομίας …', translation:'… from a bequest …', reading:'Excerpt from fragment c',
    notes:'Fredrich distributes the fragments among four lists, two beside one another on each anta. The texts include donors’ names and sums in denarii. Fig. 99 shows an inscribed capital. Fig. 100 assembles the surviving blocks and indicates the proposed positions of lost portions.',
    images:['bequests-capital','bequests-arrangement'],
    links:[['PHI Greek Inscriptions · Miletos 75',PHI+'252179'],['PHI Greek Inscriptions · Milet VI.2, 958 (fragment)',PHI+'351749']], approximate:true,
  },
  {
    id:'milet-5', number:'5', title:'Fragment of the theatre dedication', type:'Dedicatory inscription', phase:'later',
    date:'Nero, 54–68 CE, in the joined edition', locus:'Formerly assigned to the north stoa. Reattributed to the theatre.',
    element:null, pdf:99, locator:'pp. 107–108, no. 5, fig. 101',
    greek:'[Αὐτοκράτορι] Καίσαρι Σεβαστῶ[ι καὶ]\n[Ἀπόλλωνι Δι]δυμεῖ καὶ τῶι Δήμ[ωι]',
    translation:'[To Imperator] Caesar Augustus [and to Apollo] Didymeus and the People.',
    reading:'The fragment in Fredrich’s edition, with supplements',
    notes:'Fredrich attributed inv. 37 to the north stoa wall and associated it with Augustus. Herrmann and McCabe incorporated it into the dedication of the first Roman theatre stage to Nero, Apollo Didymeus and the People. Here its photograph is retained with the old edition number and the later reading.',
    images:['augustus-fragment'],
    links:[['PHI Greek Inscriptions · Milet VI.2, 928',PHI+'351657'],['PHI Greek Inscriptions · Miletos 86',PHI+'252189']],
  },
  {
    id:'milet-6', number:'6', title:'Dedications concerning the family of Apollonios', type:'Honorific dedications', phase:'later',
    date:'Early Roman imperial period', locus:'North stoa wall, probably the exterior',
    element:'court-walls', pdf:99, locator:'pp. 107–108, no. 6',
    greek:'[Γαίωι Ἰουλίωι]\n[Ἰουλίου Ἀπολ]λωνίο[υ] ἥρωος\nἘπικρά[τει] κ[αὶ]\nτῶι Δή[μωι]', translation:'[To Gaius Julius] Epikrates, son of [Julius Apol]lonios the hero, and to the People.',
    reading:'Excerpt of Fredrich’s restoration of fragments b–c',
    notes:'Fredrich groups the fragments into four dedications on the northern stoa wall. Emme withdrew his earlier attribution of an inscribed block from this group to the courtyard monument after examining it in 2015 (2021, p. 71 n. 280).',
    images:['apollonios-edition'], approximate:true,
    links:[['PHI Greek Inscriptions · Miletos 370 (a)',PHI+'252460'],['PHI Greek Inscriptions · Miletos 374 (b–c)',PHI+'252464'],
           ['PHI Greek Inscriptions · Miletos 315 (d–e)',PHI+'252406'],['PHI Greek Inscriptions · Miletos 645 (f)',PHI+'252746']],
  },
  {
    id:'milet-7', number:'7', title:'Honours for Eukrates and his family', type:'Honorific decrees', phase:'later',
    date:'Early Roman imperial period', locus:'Wall of the council hall, probably the east face',
    element:'hall-lower', pdf:100, locator:'pp. 108–112, no. 7, fig. 102',
    greek:'ἔδοξε τοῖς συνέδρο[ι]ς· γνώμη ἐπιστατ[ῶ]ν·\nἐπεὶ ὁ ἀρχιερεὺς Γά[ϊος Ἰο]ύλιος [Ἰ]ουλίου Ἀπολ-\nλωνίου ἥρωος υἱὸς Ε[ὐ]κράτης [φιλ]όπατρ[ι]ς …',
    translation:'The councillors resolved, on a proposal of the chairmen: since the high priest Gaius Julius Eukrates, son of Julius Apollonios the hero, is devoted to his city …',
    reading:'Excerpt from fragment a, lines 3–5',
    notes:'The fragments belonged to columns of varying width on the second orthostat course, approximately 0.91 m high. Fredrich argues for the east wall. The marker identifies the wall and course at an indicative position. The photograph shows the joined fragment a.',
    images:['eukrates-fragment'], links:[['PHI Greek Inscriptions · Miletos 46 (a–i)',PHI+'252151']], approximate:true,
  },
  {
    id:'milet-8', number:'8', title:'Fragmentary name on a statue plinth', type:'Statue inscription', phase:'context',
    date:'Archaic. PHI gives 575–550 BCE with a question mark', locus:'Found in the courtyard, original display location uncertain',
    pdf:104, locator:'p. 112, no. 8, fig. 103', element:null,
    greek:'[– –]αξιμανδρο[– –]', translation:'… of Anaximandros …', reading:'Surviving name with losses on both sides',
    notes:'The fragment, inv. 358, belongs to the lower part of a draped statue and predates the standing complex. Its original location and the association with Anaximander the philosopher remain uncertain.',
    images:['anaximandros-base'], links:[['PHI Greek Inscriptions · Miletos 311',PHI+'252402']],
  },
  {
    id:'milet-12', number:'12', title:'The base of Lichas', type:'Honorific base; later re-use', phase:'context',
    date:'Around 200 BCE, with Roman re-use', locus:'Found a few steps outside the propylon',
    pdf:107, locator:'pp. 115–117, no. 12, figs. 104–105', element:null,
    greek:'ὁ δῆμος ὁ Μιλησίων\nΛίχαντα Ἑρμοφάντου\nἀρετῆς ἕνεκεν καὶ εὐνοίας\nτῆς εἰς αὐτόν',
    translation:'The People of Miletos [honoured] Lichas son of Hermophantos for his virtue and goodwill towards it.',
    reading:'Opening of the earlier text',
    notes:'The round white marble base, inv. 211, was reused for an honour to Lucius Domitius Ahenobarbus. The earlier epigram may refer to a predecessor of the surviving propylon. The display locations of both phases are uncertain.',
    images:['lichas-base'], links:[['PHI Greek Inscriptions · Miletos 450 (a)',PHI+'252539'],['PHI Greek Inscriptions · Miletos 362 (b)',PHI+'252452']],
  },
  ...contextInscriptions,
].sort((a,b)=>Number(a.number)-Number(b.number));

export function inscriptionAnchors(architecture) {
  const stat=architecture.userData.architecture;
  const hall=-stat.length/2+stat.hallDepth;
  const east=stat.length/2;
  const width=stat.width/2;
  const [house]=architecture.userData.inscriptionSurfaces['milet-1'];
  const [gate]=architecture.userData.inscriptionSurfaces['milet-2'];
  return {
    'milet-1':{point:[house.x+.025,house.y,house.z],normal:[1,0,0],distance:19},
    'milet-2':{point:[gate.x+.025,gate.y+.085,0],normal:[1,0,0],distance:7.9},
    'milet-3':{point:[east+2.30,3.85,-4.11],normal:[1,0,0],distance:10.2,oblique:-.56},
    'milet-4':{point:[east+.39,5.78,3.72],normal:[0,0,-1],distance:6,oblique:.42},
    'milet-6':{point:[17,2.75,-width-.035],normal:[0,0,-1],distance:9},
    'milet-7':{point:[hall+.035,2.20,.95],normal:[1,0,0],distance:7},
  };
}
