# Historique des migrations

Ce fichier regroupe les anciennes listes `MIGRATION-xx-FICHIERS.txt`. Chaque
entrée indique le thème de la livraison et les fichiers envoyés à ce moment-là.
Certains fichiers cités ont depuis été supprimés ou remplacés : la liste reflète
l'état de la livraison, pas le dépôt actuel. Pour le détail de chaque version,
consulter l'historique Git.

## 136 — En jeu : communauté Roblox au lieu des amis

- Le panel SchoolRP et =enjeu vérifient tous les membres de la communauté Roblox, en plus des comptes liés de la famille. Un
  compte sans lien Discord apparaît sous son pseudo Roblox (sans rôle ni XP x2).
- Joueurs dont la confidentialité Roblox cache le jeu : affichés à part (« jeu masqué »), avec le réglage à changer.
- L'activité Discord « Joue à … SchoolRP » compte aussi comme en jeu.
- Cookie refusé : l'alerte à la direction ne partait pas, Roblox refusant aussi les lectures sans compte. Le panel n'affiche
  plus « Aucun membre en jeu » dans ce cas. =diagnostic vérifie la lecture de la communauté.
- Modifiés : `systems/qgPresence.js`, `systems/qgDiagnostic.js`, tests.

## 135 — Candidature avec MP fermés

- Si le bot ne peut pas envoyer la première question en MP, la personne reçoit une explication pour ouvrir ses MP au lieu
  d'une erreur en anglais, et sa candidature n'est plus bloquée. Les dossiers déjà bloqués sans réponse peuvent recommencer.
- Partout ailleurs, un MP impossible est expliqué en français.
- Modifiés : `systems/qgSchoolApplications.js`, `systems/qgServer.js`, tests.

## 134 — Cookie Roblox refusé signalé

- Avec un cookie expiré, le panel SchoolRP affichait « Aucun membre en jeu » sans rien dire. Une alerte part maintenant dans
  le journal de la direction (et un message quand il remarche) ; =enjeu et =diagnostic l'indiquent aussi.
- =diagnostic affiche le compte Roblox connecté. Cookie nettoyé partout (guillemets, préfixe, retours à la ligne).
- Ajouté : `utils/robloxCookie.js`. Modifiés : `systems/qgPresence.js`, `systems/qgDiagnostic.js`, `systems/qgAccept.js`,
  `utils/qgRoblox.js`, tests.

## 133 — =acp avec les nouveaux grades Roblox

- =acp refusait d'agir (« Plusieurs rangs Membre confirmé ») à cause des variantes + Gestion et + Recruteur. Le rang est
  maintenant trouvé par son identifiant, puis par son nom exact.
- Modifiés : `systems/qgAccept.js`, tests.

## 132 — Nouveaux grades de la communauté Roblox

- Le rang « Membre gestion » n'existe plus : six rangs sont attribués selon les rôles Discord. Confirmé, ou Expert (aussi
  Prestigieux et Senior), seul, « + Gestion » (Exécutant ou Responsable) ou « + Gestion + Recruteur » (Recrutement, IG).
- Variantes gestion et recruteur données une semaine après le rôle. Un Membre Test attend toujours sa confirmation.
- Rangs reconnus par identifiant (renommage sans effet). Manager et Fondateur jamais modifiés.
- Modifiés : `utils/qgRoblox.js`, tests.

## 131 — Commandes de modération

- =warn, =mute/=unmute, =kick, =ban (définitif ou temporaire, débanni automatiquement)/=unban, =bl/=unbl/=bl liste
  (blacklist : rebanni à son retour), =casier, =lock/=unlock, =slowmode. Même historique et mêmes droits que /sp :
  Direction et Gestion Support ; ban et blacklist réservés à la Direction et au responsable Support. Impossible de
  viser soi-même, la Direction ou un rôle égal ou supérieur. MP au membre sanctionné.
- Ajouté : `systems/qgModeration.js`. Modifiés : `systems/qgServer.js`, `systems/qgSanctionPanel.js`, `systems/qgHelp.js`, tests.

## 130 — Panel SchoolRP toutes les 30 secondes

- Panel SchoolRP, rôle XP x2 et temps de jeu mis à jour toutes les 30 secondes (au lieu de 3 minutes).
- Modifiés : `systems/qgPresence.js`, `systems/qgServer.js`, tests.

## 129 — Émoji du panel SchoolRP

- Titre du panel SchoolRP avec l'émoji :announcement: du serveur (🏫 s'il est introuvable).
- Modifiés : `systems/qgPresence.js`, tests.

## 128 — Panel SchoolRP réservé à la famille

- Le panel SchoolRP, le rôle XP x2 et le temps de jeu ne concernent plus que les membres de la famille.
- Modifiés : `systems/qgPresence.js`, tests.

## 127 — Présences Roblox par lots de 50

- Roblox refuse plus de 50 joueurs par requête de présence (erreur 400) : le panel SchoolRP restait vide. Lots de 50.
- Modifiés : `systems/qgPresence.js`, tests.

## 126 — Rôle en jeu SchoolRP et XP x2

- Panel du salon 1581474135530279032 simplifié : « Aucun membre en jeu » ou la liste des joueurs (problèmes dans les journaux).
- Rôle 1581477473361723462 donné aux membres sur SchoolRP, retiré dès qu'ils quittent le jeu (vérifié toutes les 3 minutes).
- Ce rôle double l'XP des messages et du vocal ; les plafonds du jour sont doublés aussi.
- Modifiés : `systems/qgPresence.js`, `systems/qgLevels.js`, tests.

## 125 — Panel SchoolRP toujours publié

- Le panel ne s'affichait pas quand aucun compte Roblox n'était lié ou quand l'appel à Roblox échouait. Il est
  maintenant toujours publié, avec la raison affichée dedans (cookie refusé, aucun compte lié, Roblox indisponible).
- Cookie collé avec « .ROBLOSECURITY= » ou des guillemets nettoyé ; cookie refusé → nouvel essai sans cookie.
- Modifiés : `systems/qgPresence.js`, tests.

## 124 — Jeu SchoolRP reconnu exactement

- Le lien de partage du jeu SchoolRP est converti une fois par le bot (avec son compte Roblox) en identifiants du jeu,
  gardés dans l'état. Panel SchoolRP, =enjeu et activité reconnaissent le jeu par ses identifiants ; le nom reste le secours.
- Modifiés : `systems/qgPresence.js`, tests.

## 123 — Panel SchoolRP et temps de jeu compté comme activité

- Toutes les 3 minutes, le bot regarde qui est sur SchoolRP (comptes Roblox de la vérification) et tient à jour un panel
  dans le salon 1581474135530279032 : membre, pseudo Roblox, depuis quand. Le message est modifié, jamais republié.
- Le temps passé sur SchoolRP compte comme activité du jour : un membre qui joue n'apparaît plus dans les inactifs.
- Modifiés : `systems/qgPresence.js`, `systems/qgInactivity.js`, `systems/qgServer.js`, tests.

## 122 — Qui est en jeu, présence aux réunions, avis sur les tickets, bilan du mois

- =enjeu : membres de la famille connectés à Roblox (comptes de la vérification) : sur SchoolRP, dans un autre jeu, en ligne.
- Présence aux réunions : MP à chaque membre de la famille dès la programmation (Je serai là / Absent / Peut-être,
  modifiable jusqu'au début ; 10 MP par minute). Comptes, absents et peut-être sur la fiche du journal de la direction.
- Avis sur les tickets : à la fermeture, l'auteur note la prise en charge de 1 à 5 étoiles en MP. Moyennes par membre
  de l'équipe chaque lundi à 9 h dans le journal ; =avis [jours] à la demande (Direction, responsables).
- Bilan du mois : le 1er à 10 h dans 1561157222032212059 : recrues, rankups, animations, Recrutement IG, jackpots,
  podium des plus actifs.
- Ajoutés : `systems/qgPresence.js`, `systems/qgMeetingRsvp.js`, `systems/qgTicketRating.js`, `systems/qgMonthlyRecap.js`.
  Modifiés : `systems/qgServer.js`, `systems/qgDirectionJournal.js`, `systems/qgHelp.js`, tests.

## 121 — Rôle Absent retiré à la fin de l'absence

- La synchronisation du rôle Absent (chaque minute) ne regardait que les membres en mémoire et s'arrêtait à la première
  erreur. Elle parcourt maintenant tous les membres du serveur, traite chaque membre à part, et retire le rôle dès
  que la date de fin est passée (ou à l'annulation). =diagnostic signale aussi un rôle Absent placé au-dessus du bot.
- Modifiés : `systems/qgSchoolFamily.js`, `systems/qgDiagnostic.js`, tests.

## 120 — Suivi d'inactivité

- Membres de la famille sans message ni présence en vocal depuis 7 jours (config.inactivityDays) : alerte chaque jour à
  partir de 18 h dans le journal de la direction, une seule fois par période d'inactivité (nouvelle alerte s'ils
  reprennent puis s'arrêtent à nouveau). Absences déclarées non signalées.
- =inactifs [jours] (Direction et responsables) : liste complète, avec grade, dernière activité et absences à part.
- Ajouté : `systems/qgInactivity.js`. Modifiés : `systems/qgServer.js`, `systems/qgHelp.js`, tests.

## 119 — Recrutement IG : rôles existants repris, doublons supprimés

- Le rôle existant « … Recrutements IG » (au pluriel) n'était pas reconnu : le bot avait créé un doublon. Il reconnaît
  maintenant « Recrutement(s) IG », « in game » et « en jeu », ne crée plus jamais ces rôles, et au démarrage déplace les
  membres du doublon vers le vrai rôle puis supprime le doublon qu'il avait créé.
- Rôles fixés par identifiant : exécutant 1579281810658173143, responsable 1579281923505913936 (prioritaires sur le nom).
- Modifiés : `systems/qgCommunityUpgrade.js`, tests.

## 118 — Casino : duels, jackpot commun, roi du casino de la semaine

- =duel @membre mise : pile ou face entre deux joueurs (même mise, le gagnant prend tout) ; le membre défié accepte
  ou refuse en 2 minutes. Casino ouvert et accès au casino requis pour les deux.
- Jackpot commun : 5 % de chaque mise perdue remplit la cagnotte (base 5 000 jetons) ; trois 7 aux machines à sous
  la remportent, annonce dans le salon du casino. =jackpot : montant actuel.
- =casino semaine : classement du gain net de la semaine. Le lundi à partir de 10 h, le premier (s'il est gagnant)
  reçoit le rôle « 🎰 Roi du casino » pour la semaine (retiré au précédent) et est annoncé dans le classement du casino.
- Ajouté : `systems/qgCasinoExtras.js`. Modifiés : `utils/casinoStore.js`, `systems/qgCasino.js`, `systems/qgServer.js`,
  `systems/qgHelp.js`, tests.

## 117 — Rang Roblox des exécutants une semaine après

- Le rang « Membre gestion » de la communauté Roblox est donné une semaine après l'obtention du rôle d'exécutant
  (date enregistrée par le bot) ; avant, le membre garde son rang « Membre confirmé ». Exécutants déjà en place :
  inchangés. Texte du panel « Devenir exécutant » mis à jour.
- Modifiés : `utils/qgRoblox.js`, `systems/qgPanels.js`, tests.

## 116 — Suivi du Recrutement IG et =diagnostic

- =ig PseudoRoblox [note] (pôle Recrutement IG, Direction) : note un joueur abordé en jeu (pseudo vérifié sur Roblox,
  pas de doublon pendant 30 jours). Le bot suit ce joueur : arrivée sur le Discord (compte de sa vérification),
  candidature, acceptation ; l'exécutant reçoit un MP à l'arrivée et à l'acceptation. =ig liste : ses joueurs ;
  =ig stats [jours] (responsable, Direction) : résultats par exécutant. Bilan chaque lundi à 9 h dans le journal.
- =diagnostic (Direction) : permissions du bot, rôles au-dessus du rôle du bot, rôles non mentionnables, salons
  utilisés par le bot introuvables ou sans les permissions nécessaires, salons de la configuration supprimés.
- Ajoutés : `systems/qgIgRecruitment.js`, `systems/qgDiagnostic.js`. Modifiés : `systems/qgServer.js`, `systems/qgHelp.js`, tests.

## 115 — Nouveau pôle Recrutement IG (en jeu)

- Panel « Devenir exécutant » : septième équipe « Exécutant Recrutement IG » (🎮), avec candidature, responsable
  pingé, places libres, effectif, rôle d'exécutant donné automatiquement au responsable, retrait de famille, rang
  Roblox des exécutants et accès aux vocaux famille.
- Rôles retrouvés par leur nom (« Recrutement IG », « Recrutement in game », « Recrutement en jeu » ; « Responsable »
  pour le responsable), sinon créés : « 🎮・Exécutant Recrutement IG » et « 🎮・Responsable Recrutement IG ».
- Modifiés : `utils/qgAdmin.js`, `systems/qgPanels.js`, `systems/qgSchoolApplications.js`, `systems/qgCommunityUpgrade.js`,
  `systems/qgExpel.js`, `utils/qgRoblox.js`, `systems/qgSchoolVoice.js`, tests.

## 114 — Commandes =test, =confirmé, =expert, =senior, =prestigieux, =grades

- =test, =confirmé (ou =confirme), =expert, =senior, =prestigieux : nombre de membres du grade et la liste, en petit,
  avec la date où chacun a reçu le grade. =grades : nombre de membres de chaque grade et le total.
- Ajouté : `systems/qgGradeCount.js`. Modifiés : `systems/qgServer.js`, `systems/qgHelp.js`, tests.

## 113 — /profil : ancienneté dans le QG ; plus d'XP en vocal

- /profil comptait l'ancienneté depuis l'arrivée sur le serveur Discord : elle part maintenant de l'arrivée dans
  la famille (acceptation), et seulement à défaut de l'arrivée sur le serveur.
- XP vocal (micro et son activés) : 15 XP toutes les 2 minutes au lieu de 10, +10 XP en partageant son écran ou sa
  caméra ; plafond vocal 800 XP par jour (messages : toujours 500). Texte du salon niveaux mis à jour.
- Modifiés : `systems/qgProfile.js`, `systems/qgCommunityUpgrade.js`, `systems/qgLevels.js`, tests.

## 112 — Panel des vocaux : actions en file, renommage non bloquant, anciens panels remplacés

- Plus de « Une modification est déjà en cours » : les actions d'un même vocal sont exécutées l'une après l'autre.
- Renommage : Discord limite à 2 changements de nom toutes les 10 minutes ; le bot n'attend plus, il prévient et le
  nom change dès que possible.
- Au démarrage, les vocaux déjà ouverts reçoivent le panel actuel (l'ancien panel est supprimé et remplacé).
- Public / privé et caméra / stream instantanés : toutes les permissions du vocal changent en une seule requête
  (avant : une requête par rôle, ralentie par la limite de Discord, environ 15 s).
- Une action que Discord fait attendre plus de 12 s ne bloque plus les suivantes (message « Discord met du temps… »).
  Un panel impossible à modifier est remplacé par un panel neuf ; chaque erreur est signalée et écrite dans les logs.
- Modifiés : `systems/qgVoiceControls.js`, `systems/qgMaintenance.js`, tests.

## 111 — Vocaux temporaires : bloquer, expulser, caméra et stream, récupérer la propriété

- Menu « Membres bloqués » : ils ne peuvent jamais entrer, même si le vocal est public, et sont déconnectés.
- Menu « Expulser » : déconnecte un membre ; en vocal privé, il perd aussi son autorisation.
- Bouton caméra et stream : désactivés pour tous sauf le propriétaire, puis réautorisés.
- Appel d'un gérant : mention des rôles Directeur et Superviseur (retrouvés par leur nom, ou config.voiceCallRoles).
- Bouton « Récupérer la propriété » : un membre présent peut la reprendre si le propriétaire a quitté le vocal
  depuis 5 minutes (jamais automatique ; le retour du propriétaire annule l'absence).
- Modifiés : `systems/qgVoiceControls.js`, `systems/qgSchoolVoice.js`, tests.

## 110 — Vocaux temporaires : réglages sur le panel, appel d'un gérant, 🌲

- Les réglages s'appliquent directement sur le panel du vocal (plus de copie privée du panel).
- Accès public / privé : plus de chargement infini (permissions modifiées en parallèle, panel mis à jour sur place).
- Un seul menu « Membres autorisés » : on coche ou décoche, les autorisations suivent.
- Bouton « Appeler un gérant » (:gapolice:) : la raison part dans 1561157154507853875 avec « J'arrive dans 10 min »,
  « 30 min », « Pas disponible » et « Abus · exclure 6 h ». Le panel du vocal affiche qui arrive et qui n'est pas
  disponible, et l'auteur de l'appel. Un appel toutes les 10 minutes au plus.
- Emojis du serveur : :crown: (crown~1) pour le propriétaire, :padlock_crown: pour l'accès, :strongpepe: pour les places et membres.
- Nom du vocal à la création : « 🌲・Salon de … » ; un nom modifié garde toujours « 🌲・ » devant.
- Modifiés : `systems/qgVoiceControls.js`, `systems/qgSchoolVoice.js`, tests.

## 109 — Salons de réunion refaits, vocaux temporaires sans transfert automatique

- Salons « réunion-famille » et « discu-réunion » refaits une fois dans la catégorie 1561157144731058236 :
  accès réservé à la Direction et au rôle 1561363081018474626 (ouvert seulement pendant les réunions).
- Vocaux temporaires : plus de transfert automatique quand le propriétaire part (seulement avec le menu
  « Transférer »). Panel du vocal présenté comme le panel recruteur (boutons à droite, menus des membres dessous).
- Modifiés : `systems/qgMeetings.js`, `systems/qgMaintenance.js`, `systems/qgVoiceControls.js`,
  `systems/qgSchoolVoice.js`, tests.

## 108 — /musique par salon, réunions ouvertes 5 min avant et fin automatique

- /accueil-vocal devient /musique ; /musique changer salon:(Attente entretien | Attente aide | Réunion) fichier:… pour
  une musique par salon (ou origine:Vrai). Le statut montre la musique de chaque salon.
- Réunion : les salons ouvrent 5 minutes avant l'heure prévue (annonce « La réunion du QG va commencer »). Le bot
  joue la musique dans la réunion tant qu'aucun membre de la Direction n'y est, puis s'en va. La réunion se
  termine toute seule (salons refermés) quand la conférence est vide depuis 2 minutes après le début.
- /conference retirée des commandes du serveur (on garde /réunion).
- Modifiés : `systems/qgVoiceReception.js`, `systems/qgMeetings.js`, `systems/qgServer.js`, `index.js`, tests.

## 107 — Présentation du QG plus republiée au démarrage

- Correctif : la maintenance prenait la présentation du QG (publiée par son propre module) pour un panneau retiré,
  la supprimait, puis elle était republiée à chaque démarrage. Seul le panneau des notifications est retiré.
- Modifiés : `systems/qgMaintenance.js`, tests.

## 106 — /accueil-vocal musique

- Nouvelle sous-commande /accueil-vocal musique (Direction, Responsable recrutement) : joindre un fichier audio
  (mp3, ogg, wav, m4a, flac ; 25 Mo max) remplace la musique d'attente des deux salons. Le fichier est vérifié
  (lu par FFmpeg) avant d'être utilisé, la boucle repart tout de suite, et il est gardé dans le dossier de données
  (il survit aux mises à jour). Option « origine » : revenir à la musique du projet. Le statut affiche la musique.
- Modifiés : `systems/qgVoiceReception.js`, tests.

## 105 — Rôle mentionné par les annonces d'animation, musique remplaçable

- Les annonces d'animation mentionnent le rôle 1561363081018474626 (au lieu du séparateur « A / Sanctions / Grade »).
- La musique d'attente (`assets/audio/qg/attente-entretien.mp3`) peut être remplacée librement : les tests ne
  vérifient plus son empreinte, seulement qu'elle se lit.
- Modifiés : `systems/qgAnimations.js`, tests.

## 104 — Panel des gestions : exécutants et places libres

- Sous chaque équipe du panel « Devenir exécutant » : le rôle d'exécutant, puis chaque membre en petit et
  « Place libre » pour chaque place restante (deux places par équipe, responsable non compté).
- Modifiés : `systems/qgPanels.js`, tests.

## 103 — Questions d'entretien revues, récap de l'annonce renvoyé

- Guide d'entretien : questions 1, 4 et 7 supprimées ; « Qu'est-ce que signifie, pour toi, le respect… » ; la
  question sur la provocation devient une mise en situation précise ; la question « Si tu es accepté… » est
  posée en dernier, après les mises en situation. Situation 2 : « Deux membres du QG » ; situation 3 : « Ton
  meilleur ami, membre du QG » ; situation 5 : « Que fais-tu ? ».
- Nouvelle première question : se présenter brièvement (prénom, âge, qualité et défaut, activité dans la vie).
  La mise en situation sur le manque de respect passe dans les situations (situation 2, 6 situations au total).
- L'aperçu de l'annonce est renvoyé une fois en MP pour les animations à venir pas encore publiées.
- Modifiés : `config/qgInterviewGuide.js`, `systems/qgAnimations.js`, tests.

## 102 — Aperçu de l'annonce en MP avant publication

- L'annonce d'une animation est préparée automatiquement, mais n'est plus publiée d'office : l'animateur reçoit en
  MP l'aperçu exact (description, date, format, places, familles, emojis du serveur ; mention du rôle écrite en
  clair) avec trois boutons : Publier l'annonce, Modifier la description (courte et détaillée), Ne pas annoncer.
  L'aperçu suit les modifications de l'animation tant qu'elle n'est pas publiée. Publication : mention du rôle
  « A / Sanctions / Grade » et lien ajouté dans le planning. S'applique aussi aux animations déjà créées.
- L'aperçu s'affiche aussi sur Discord (message privé visible par l'animateur seul) juste après la création, et le
  bouton « 📣 Annonce » de la fiche d'une animation le réaffiche à tout moment (utile si les MP sont fermés).
- Bouton « S'inscrire » (planning et annonce) avec l'emoji :statusonline: du serveur.
- Modifiés : `systems/qgAnimations.js`, `systems/qgServer.js`, tests.

## 101 — Annonce des nouvelles animations, planning simplifié

- À la création d'une animation : annonce dans 1562191460873404436 avec mention du rôle « A / Sanctions / Grade »,
  présentée comme un panel (pas comme un log) : titre, description, date, durée, format, animateur, places,
  familles invitées, récompenses, avec les emojis du serveur dont le nom correspond (sinon emojis standard), et
  un bouton « S'inscrire » à droite qui mène au planning 1562845037799280650. L'annonce suit les modifications
  et annulations ; supprimée à la main, elle n'est pas republiée. Les animations créées avant ne sont pas annoncées.
- Planning : seulement le titre et le lien vers l'annonce, avec « S'inscrire » à droite (un second appui
  désinscrit).
- Modifiés : `systems/qgAnimations.js`, tests.

## 100 — Animations en direct, panel animations, familles invitées, /testanim

- Salon help-qg : l'effectif n'y est plus affiché.
- Panel du salon des animations présenté comme le panel recruteur (boutons directs : Créer, Mes animations,
  Publications, Statistiques, Propositions, Proposer).
- Création : format « Animation groupée » ou « Équipes » (joueurs max par équipe, équipes aléatoires ou non) et
  familles invitées choisies dans la liste des familles actives (deux menus). Les membres du serveur dont le compte
  Roblox est dans ces familles sont invités comme les inscrits.
- MP personne par personne 1 h avant (avec accès au vocal d'attente) et 15 min avant, avec le lien du vocal
  1561466341989425273 : déplacement automatique à l'heure prévue.
- À l'heure prévue : catégorie au-dessus des vocaux communautaires (vocal commun ou un vocal par équipe, chat
  réservé à l'équipe avec mention de ses membres, rassemblement si équipes non aléatoires, annonces réservées à
  l'équipe animation, discussion commune) ; tout le monde voit les vocaux sans y entrer. Invités déplacés
  (aléatoirement en équipes), retardataires déplacés ensuite ; confirmation à l'animateur dans 1561461409080934440.
- Panneau « en direct » sous le panel animations : Mute all / Unmute all (sauf Direction, Responsable et
  Exécutants animation, depuis un vocal de l'animation) et Terminer. Nettoyage 30 min après la fin prévue.
- /testanim (équipes aléatoires ou animation groupée) : tout le déroulé immédiatement, MP compris.
- Chat de chaque vocal d'équipe : pour chaque joueur, pseudo Roblox à copier et lien de son profil (aperçus de
  liens masqués) ; un retardataire est présenté de la même façon en arrivant.
- Salons de l'animation : fils, messages vocaux et soundboard interdits aux joueurs, à @everyone et à Hors du QG.
- Correctif : « Créer » depuis le panel animations provoquait l'erreur MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2
  (le formulaire tentait de modifier le panel). La suite s'affiche désormais en message privé.
- Ajoutés : `systems/qgAnimationLive.js`, `commandes/testanim.js`, `tests/qgAnimationLive.test.js`. Modifiés :
  `systems/qgAnimations.js`, `systems/qgPanels.js`, `systems/qgServer.js`, `index.js`.

## 99 — Réglages faits à la main respectés, panneau des notifications supprimé

- Au démarrage, l'espace recruteur et l'espace Support remettaient l'emplacement et les permissions de leurs
  salons ; le casino replaçait ses salons ; la prison renommait son rôle toutes les minutes. Les salons et
  rôles existants ne sont plus touchés : seuls les éléments manquants sont créés.
- Panneaux : un panneau supprimé à la main n'est plus republié (il est archivé). Le panneau des notifications
  est retiré pour de bon : son message est supprimé et il ne revient plus.
- Modifiés : `systems/qgMaintenance.js`, `systems/qgSchoolSetup.js`, `systems/qgInterviews.js`,
  `systems/qgSupportWorkspace.js`, `systems/qgCasino.js`, `systems/qgRpStatus.js`, tests.

## 98 — Tranche d'âge retrouvée pour tous les membres vérifiés

- La fiche de vérification était réécrite sans la tranche d'âge quand un membre quittait puis revenait sur le
  serveur, ou complétait son profil après coup : +18 / +13 manquait dans l'effectif. La tranche est maintenant
  reprise de la vérification la plus récente de l'historique, et conservée lors de ces réécritures.
- Modifiés : `systems/qgAgeProfiles.js`, `systems/qgProfileCatchup.js`, `utils/qgVerificationMembership.js`, tests.

## 97 — Effectif : date à laquelle le rôle a été mis

- Sous chaque rôle de l'effectif, la date affichée est celle où le membre a reçu ce rôle : enregistrée à
  chaque ajout de rôle, et reprise une fois du journal d'audit Discord pour le passé (Discord garde
  45 jours). Sinon : arrivée dans la famille, puis arrivée sur le serveur. Plus de « date inconnue ».
- Ajouté : `systems/qgRoleSince.js`. Modifiés : `systems/qgCommunityUpgrade.js`, `systems/qgServer.js`,
  `systems/qgMaintenance.js`, tests.

## 96 — Annonces dans le salon rank-up

- Le salon rank-up n'affichait que son panneau : aucun changement de grade n'y était publié. Désormais, chaque
  rankup, derank et avertissement (et sa levée) y est annoncé avec mention du membre, quelle que soit l'origine :
  /rankup, /derank, décisions de réunion (« décidé en réunion »), fin de période de test, sanctions.
  Le motif n'est pas affiché (il reste dans les logs et le journal de la direction).
- Rattrapage unique au démarrage : les décisions de la dernière réunion appliquée (rankups, deranks,
  avertissements) sont publiées dans le salon rank-up avec la date de la réunion (« décidé en réunion du … »).
- Ajouté : `systems/qgRankAnnounce.js`. Modifiés : `utils/qgAdmin.js`, `systems/qgMaintenance.js`, tests.

## 95 — Candidatures de gestion, effectif détaillé, permissions manuelles, statut vocal

- Candidatures de gestion : une fiche par candidature dans le salon 1572378216960757971 (le candidat n'y a pas
  accès, plus de salon privé créé), avec ping du rôle responsable de la gestion et deux boutons, Accepter et
  Refuser. La fiche passe en vert ou rouge, boutons désactivés. Acceptée : rôle d'exécutant donné et annonce
  dans 1561157222032212059 qui mentionne le candidat et lui dit de convenir d'un horaire avec le responsable.
  Refusée : MP au candidat.
- Effectif : le détail des membres apparaît sous chaque rôle (Direction, Responsables, grades, Exécutants),
  avec la tranche d'âge après la date : « @membre - date · +18 ».
- Permissions réglées à la main conservées : maintenance par séparateurs coupée une fois, le casino ne
  réécrit plus les catégories et salons existants (ouverture / fermeture : seules les permissions qui changent),
  le rôle Référent n'est ajouté que là où il n'a pas encore d'accès. Rôle « Membre de la semaine » jamais modifié.
- « Définir le statut du salon vocal » : retiré à tous les rôles et salons, sauf Direction et Responsables ;
  autorisé à tous dans les vocaux dont le nom contient « bureau ». Au démarrage et à chaque nouveau vocal.
- Ajoutés : `systems/qgVoiceStatus.js`, `tests/qgPermissionsManagement.test.js`. Modifiés :
  `systems/qgSchoolApplications.js`, `systems/qgCommunityUpgrade.js`, `systems/qgCasino.js`,
  `systems/qgReferent.js`, `systems/qgSeparatorPermissions.js`, `systems/qgMemberOfWeek.js`,
  `systems/qgMaintenance.js`, `systems/qgServer.js`, tests.

## 94 — Prise en charge automatique des tickets

- Le premier membre de l'équipe autorisée qui écrit dans un ticket sans responsable le prend en charge
  automatiquement (même message que le bouton « Prendre en charge »). L'auteur du ticket ne le prend jamais.
- Modifiés : `systems/qgServer.js`, tests.

## 93 — Nouvelles questions de candidature

- 12 questions au lieu de 10 : casier SchoolRP, raison du départ des anciennes familles, disponibilités au
  quotidien, adaptation du quotidien pour le QG, longueur attendue (3 à 5 lignes) pour la motivation, le
  désaccord et l'engagement, et accord sur l'activité obligatoire (inactivité = derank possible).
- Chaque candidature garde sa liste de questions : celles commencées avant le changement finissent avec
  les anciennes. Compteur « x/12 » calculé automatiquement.
- Modifiés : `systems/qgSchoolApplications.js`, tests.

## 92 — Musique moins forte et second salon d'attente

- Musique de fond baissée : 60 % (12 % pendant la voix) au lieu de 100 % (20 %), réglages remplacés une fois ;
  toujours modifiables avec /accueil-vocal volume.
- Salon 1561466341989425273 : même musique dès qu'un membre s'y trouve, avec l'annonce « Merci de patienter.
  Vous allez bientôt être déplacés. » (`assets/audio/qg/deplacement.mp3`) toutes les 30 secondes.
- Annonce de déplacement remplacée par la voix Jessica (ElevenLabs) fournie, comme l'accueil.
- Aucun rôle requis : n'importe quel membre présent dans l'un des deux salons fait venir le bot.
- Le bot ne peut occuper qu'un vocal par serveur : l'attente entretien est prioritaire ; le bot passe d'un
  salon à l'autre selon qui attend.
- Modifiés : `systems/qgVoiceReception.js`, tests. Ajouté : `assets/audio/qg/deplacement.mp3`.

## 91 — Relance des candidats en attente d'entretien

- Le délai part de la dernière nouvelle du candidat : acceptation écrite, passage dans le vocal d'attente ou
  un bureau, message dans le salon des disponibilités.
- 48 h sans nouvelles : MP de relance. 24 h avant la fermeture : dernier rappel. Après
  `config.interviewExpiryDays` (7 jours par défaut) : dossier « Fermée — sans réponse du candidat » (fiche
  grise), rôle d'attente retiré, MP ; le candidat peut recandidater. Journal : `recruitment.expired`.
- Modifiés : `systems/qgInterviews.js`, `systems/qgServer.js`, tests.

## 90 — Sécurité du serveur

- Anti-phishing / token grab (tout le monde sauf le propriétaire) : liens qui imitent Discord, Steam ou Roblox,
  liens d'arnaque (appât + promesse + lien inconnu), domaines interdits et fichiers exécutables → message
  supprimé, pause 6 h, MP « compte peut-être piraté ».
- Compte piraté : même message dans 3 salons en 30 secondes → tous supprimés, pause 6 h, MP.
- Hors Direction : @everyone / @here, mentions de masse (5 membres ou 3 rôles), invitations vers un autre
  serveur → supprimés, pause 10 minutes.
- Anti-raid : 10 arrivées en 60 secondes → mode raid 30 minutes (prolongé à chaque vague), comptes de moins
  de 7 jours expulsés. =raid on / =raid off (Direction).
- Anti-nuke (journal d'audit) : salons / rôles supprimés ou créés, bans, expulsions, webhooks en masse →
  l'auteur perd ses rôles (un bot est expulsé) ; bot ajouté hors propriétaire → expulsé ; Administrateur donné
  → retiré. Exemptés : propriétaire, le bot, `config.securityTrustedIds`.
- Alertes dans le journal de la direction (mention du propriétaire pour raid et nuke). =securite : état.
- Ajoutés : `systems/qgSecurity.js`, `tests/qgSecurity.test.js`. Modifiés : `systems/qgServer.js`,
  `systems/qgHelp.js`.

## 89 — Compte rendu obligatoire après l'entretien

- « Accepter » et « Refuser » du panel recruteur ouvrent d'abord le formulaire de compte rendu, pré-rempli
  (« Accepté — arrivée le JJ/MM/AAAA » + durée de PDT, ou « Refusé le JJ/MM/AAAA » + « Aucune »). La
  décision n'est appliquée qu'à l'envoi du formulaire, avec les mêmes contrôles qu'avant, puis le compte rendu
  est publié. Le salon des comptes rendus est vérifié avant la décision. Le bouton « Compte rendu » reste pour
  compléter un dossier.
- Statistiques de recrutement : nombre de comptes rendus manquants, au total et par recruteur.
- Modifiés : `systems/qgInterviews.js`, `systems/qgRecruitmentStats.js`, tests.

## 88 — Fin de PDT automatique, membre de la semaine, familles invitées aux animations

- Fin de période de test : à l'échéance (PDT ouverte avec /pdt, sinon arrivée dans la famille + 7 jours,
  `config.testPeriodDays`), une fiche est publiée dans le salon 1562090387588390942 avec l'activité de la
  période et les observations. Boutons (Direction, responsable recrutement) : Valider → Membre Confirmé,
  Prolonger 7 jours (nouvelle fiche à la nouvelle échéance), Retirer de la famille (motif, même retrait
  que =derank). La fiche passe en vert, gris ou rouge et ses boutons sont désactivés.
- Membre de la semaine : chaque lundi à partir de 10 h, annonce dans le salon 1561157222032212059 du membre
  de la famille le plus actif (1 pt/min de vocal, 2 par message, 30 par animation présente ; Direction
  exclue), podium, et rôle « ⭐ Membre de la semaine » (créé si besoin, retiré au gagnant précédent).
- Animations : bouton « Familles invitées » à la création/modification ; les membres du serveur dont le
  compte Roblox est dans ces familles reçoivent les rappels comme les inscrits et apparaissent dans les
  participants. Nouveau rappel 15 minutes avant (en plus de celui d'une heure) ; au début, l'organisateur
  reçoit en MP la liste des inscrits et des invités.
- Ajoutés : `systems/qgTestPeriod.js`, `systems/qgMemberOfWeek.js`, `tests/qgTestWeekAnimations.test.js`.
- Modifiés : `systems/qgAnimations.js`, `systems/qgExpel.js` (retrait réutilisable), `systems/qgServer.js`.

## 87 — Sauvegardes, stats de recrutement, transfert de voc, alerte autres familles

- Sauvegarde quotidienne (à partir de 4 h, heure de Paris) de tous les fichiers .json de data/ dans le salon
  privé « 💾・sauvegardes », créé à côté du journal de la direction avec les mêmes accès. 14 gardées.
  =sauvegarde (immédiate) et =restore (en réponse au fichier, sinon la plus récente) avec bouton de
  confirmation : l'état actuel est sauvegardé avant, puis le bot redémarre.
- Statistiques de recrutement chaque lundi à partir de 9 h dans le journal de la direction, et
  =statsrecrutement [jours] : candidatures reçues, décisions écrites et orales, taux d'acceptation,
  attente moyenne avant l'entretien, décisions par recruteur, dossiers en cours.
- Vocal temporaire : si le propriétaire part et que d'autres restent, la voc passe automatiquement au membre
  suivant ; menu « Transférer la propriété » dans le panel (membre présent dans la voc).
- Autres familles School : alerte dans le journal de la direction quand un membre déjà vérifié rejoint une
  nouvelle famille, ou qu'un membre arrivé depuis moins de 7 jours en fait déjà partie.
- Ajoutés : `systems/qgBackup.js`, `systems/qgRecruitmentStats.js`, `tests/qgBackupStats.test.js`.
- Modifiés : `systems/qgServer.js`, `systems/qgSchoolVoice.js`, `systems/qgVoiceControls.js`,
  `systems/qgOtherFamilies.js`, `systems/qgHelp.js`.

## 86 — Réglages du vocal dans le tchat de la voc

- À la création d'un vocal temporaire, le panel de réglages (renommer, places, verrouiller, autoriser ou
  retirer un membre) est posté dans le tchat du vocal, avec mention du propriétaire. Le propriétaire voit
  l'historique de ce tchat ; les autres membres restent sans historique.
- Les panneaux « Mon vocal temporaire » des salons commandes sont supprimés et ne sont plus republiés.
- Modifiés : `systems/qgSchoolVoice.js`, `systems/qgSchoolSetup.js`, `systems/qgMaintenance.js`, tests.

## 85 — Musique de fond dans le vocal d'attente entretien

- Quand un candidat attend, le bot diffuse en boucle `assets/audio/qg/attente-entretien.mp3`
  (Kingdom Beat, Slowed) à plein volume ; la musique baisse pendant l'annonce puis remonte à fond.
- Une seule annonce : « accueil », à l'arrivée puis toutes les 30 secondes. Les annonces « recruteurs
  absents » et « recruteurs en bureau » ne sont plus diffusées.
- Modifiés : `systems/qgVoiceReception.js`, `tests/qgConferencesVoice.test.js`.

## 84 — Présentation du QG dans son salon

- La présentation (histoire, fondateurs, inspiration, valeurs, repères, rejoindre la famille) est publiée
  seule dans le salon 1561157179803701368, au démarrage du bot (un message, modifié ensuite).
- Le salon 📚・aide-et-faq retrouve son texte d'origine.

## 83 — Fiches de candidature traitées

- Fiche acceptée : embed vert ; refusée : rouge ; boutons (Accepter, Refuser, DDS, ticket) désactivés une
  fois la décision prise. Statut affiché en clair. Les anciennes fiches sont mises à jour au démarrage.

## 82 — Aide et FAQ version communautaire

- Salon 📚・aide-et-faq : présentation du QG (Qualité & Grandeur), histoire (ouverture, fondateurs,
  superviseurs, création du serveur), inspiration, valeurs, repères sur le serveur et, à la fin, comment
  rejoindre la famille (conditions et étapes). Textes modifiables dans `systems/qgCommunityHelp.js`.

## 81 — Plus de notifications par rôle

- Vérification d'entrée : après la tranche d'âge, le règlement s'affiche directement (plus de question
  sur les notifications). Les anciens rôles de notification encore détenus sont retirés à la validation.
- L'ancien panel « Tes notifications » ne donne plus de rôle et n'est plus republié ; `=actualite … | ping`
  ne mentionne un rôle que s'il existe encore.
- Modifiés : `systems/qgEntryVerification.js`, `systems/qgSchoolSetup.js`, `systems/qgSchoolNews.js`, tests.

## 80 — Familles actives et profils

- `activeFamilies` dans `config/qg.js` : les familles actives (49 depuis le retrait de BLACKLIST, inactive) (liste des gérants). Une communauté de
  « schoolfamily » absente de la liste est une famille inactive : ni signalée, ni affichée. Alias pour les
  communautés nommées autrement (LA NIGHTMARE → NIGHTMARE, CRPS → Crips). Diablos n'a pas de communauté.
- La famille s'affiche dans /profil (sous la carte) et dans /user (section Roblox).

## 79 — Fiche de réunion dès la programmation

- Journal de la direction : une fiche par réunion publiée dès la programmation (titre, date, durée,
  statut), puis modifiée à chaque étape (notes et décisions en préparation, validation, application,
  annulation) au lieu d'être republiée. Réunions déjà programmées comprises.

## 78 — Journal de la direction

- Salon 1570572219023630357 : actions importantes faites par une personne (rankup, derank, rétrogradation,
  avertissements avec niveau et motif, sanctions, notes, PDT, décisions et surveillances de la Fondation,
  candidatures, ouverture du recrutement, référent, annonces…). Pas les actions automatiques ni les logs.
- Après /notesmp : compte rendu complet de la réunion (notes, détails, décisions, motifs, résultats),
  une seule fois, découpé si besoin.
- Nouveau : `systems/qgDirectionJournal.js`, `tests/qgDirectionJournal.test.js`.
  Modifiés : `utils/qgAdmin.js`, `systems/qgMeetingDelivery.js`.

## 77 — Annonce de réunion programmée

- Fin de la programmation /réunion : annonce dans le salon d'annonces avec mention de la famille (titre,
  description, date et heure, durée, vocal, lien de l'événement Discord). Une seule fois ; barrée sans
  mention si la réunion est annulée ; nouvel essai chaque minute si l'envoi échoue (couvre aussi les
  réunions déjà programmées). Modifié : `systems/qgMeetings.js`, tests.

## 76 — Panel d'aide et emojis des gestions

- Le centre de commandement (salon 1565484861660069978) est remplacé par un panel d'aide : toutes les
  commandes slash (lues sur Discord, avec leurs sous-commandes) et les commandes = avec leur fonction,
  par rubrique (membres, staff, direction). Republié seulement quand la liste change.
- « Rejoindre une gestion » : chaque équipe (6, casino compris) avec l'emoji du badge de son rôle
  d'exécutant, dans le texte et dans le menu.
- Nouveau : `systems/qgHelp.js`, `tests/qgHelp.test.js`. Modifiés : `systems/qgPanels.js`,
  `systems/qgServer.js`, `systems/qgMaintenance.js`.

## 75 — Autres familles School

- Tous les membres du serveur dont le compte Roblox est connu sont vérifiés une fois par jour : une
  communauté créée par « schoolfamily » (@colonelrqt2), autre que le QG, est signalée dans le journal
  de modération avec le nom de la famille sans « SCHOOLRP » (`NOM | SCHOOLRP` → `NOM`).
- `=familles` (direction, responsable recrutement) : liste actuelle et nombre de comptes vérifiés.
- Données publiques Roblox, sans cookie. Nouveau : `systems/qgOtherFamilies.js`,
  `tests/qgOtherFamilies.test.js`. Modifié : `systems/qgServer.js`.

## 74 — Panel recruteur groupé, décisions sans confirmation

- Panel entretien en trois groupes : Déplacements (Déplacer vers soi, Attente, Ping), Décision
  (Accepter, Refuser), Dossier et entretien (Voir candidature, Compte rendu, Questions).
- Accepter / Refuser s'appliquent tout de suite, sans bouton de confirmation.
- Effectif : titre Responsables avec l'emoji :whitegavel:.

## 73 — Membres sous chaque grade dans l'effectif

- Salon effectifs : sous chaque grade de la famille, une ligne en petit par membre `@membre - date`
  (date d'arrivée dans la famille, du plus ancien au plus récent). Pas de détail dans le guide famille.
- L'effectif passe sur plusieurs messages s'il dépasse la limite de texte de Discord.

## 72 — Emojis du serveur dans les titres de l'effectif

- Direction :crown~1: (deuxième emoji « crown »), Responsables :gavel:, Grades de la famille
  :whitediamond:, Exécutants :support:. Repli sur les emojis Unicode si absents.

## 71 — Ordre des blocs de l'effectif

- Direction, Responsables, Grades de la famille, Exécutants (salon effectifs et guide famille).

## 70 — Casino dans « Devenir exécutant », rôle d'exécutant des responsables

- Panel « rejoindre une gestion » : sixième équipe **Exécutant du Casino** (candidature traitée par le
  Responsable du casino, deux places hors responsable comme les autres équipes).
- Un membre qui reçoit une responsabilité reçoit automatiquement le rôle d'exécutant de la même équipe
  (aussi pour le casino) ; rattrapage des responsables déjà en place toutes les 5 minutes. Jamais retiré.
- Modifiés : `systems/qgPanels.js`, `systems/qgSchoolApplications.js`, `systems/qgCommunityUpgrade.js`, tests.

## 69 — Casino dans l'effectif

- Responsable du casino et Exécutant du casino ajoutés aux blocs Responsables et Exécutants
  (salon effectifs et guide famille). Modifiés : `systems/qgCommunityUpgrade.js`, tests.

## 68 — Nouveaux emojis de rôle pris en compte

- La correspondance badge → emoji est recalculée quand un emoji est ajouté, retiré ou remplacé sur
  le serveur (avant : seulement si le badge du rôle changeait). Modifiés : `utils/qgRoleBadges.js`, tests.

## 67 — Effectif sans liste détaillée, responsables séparés

- Salon effectifs : un seul message (total, Direction, Grades, Responsables, Exécutants), sans la liste
  détaillée des membres ; les anciennes pages suivantes sont supprimées.
- Responsables et exécutants dans deux blocs séparés (salon effectifs et guide famille).
- Modifiés : `systems/qgCommunityUpgrade.js`, `tests/qgVoiceTools.test.js`

## 66 — Prestigieux au-dessus de Senior dans les promotions

- Ordre des grades : Test → Confirmé → Expert → Senior → Prestigieux pour /rankup, /derank, le panel
  membre, les demandes de promotion, la rétrogradation liée au tag et le menu des réunions.
- Modifiés : `systems/qgGrades.js`, `systems/qgUserPanel.js`, `systems/qgTagWatch.js`,
  `systems/qgSchoolFamily.js`, `systems/qgMeetings.js`, `systems/qgSchoolApplications.js`, tests

## 65 — Guide famille : effectif complet, Référent du QG, Prestigieux au-dessus de Senior

- « 📈 Grades et effectifs » du guide famille : direction, grades et exécutants en `EMOJI @Rôle - NOMBRE`,
  emojis retrouvés d'après les badges. Direction : Créateur, Gérant Global, Référent du QG.
- Membre Prestigieux affiché au-dessus de Membre Senior (guide, effectifs, organigramme).
- Modifiés : `systems/qgPanels.js`, `systems/qgCommunityUpgrade.js`, `systems/qgSchoolSetup.js`

## 64 — Badges de rôle reconnus dans l'effectif

- Le bot compare l'image du badge (icône) de chaque rôle aux emojis du serveur et affiche l'emoji
  correspondant : `EMOJI @Rôle - NOMBRE`. Correspondances mémorisées (`schoolRoleBadgeEmojis`),
  recalculées si un badge change. Repli : nom de l'emoji, puis emoji Unicode du rôle.
- Nouveau : `utils/qgRoleBadges.js`. Modifiés : `systems/qgCommunityUpgrade.js`, `tests/qgVoiceTools.test.js`

## 63 — Effectif complet avec les emojis du serveur

- Salon effectif : direction (Créateur, Gérant Global, Référent du QG), grades de la famille et exécutants (responsables compris), chaque rôle
  avec son emoji du serveur, le rôle et le nombre de personnes qui l'ont. L'emoji est trouvé par son
  nom (le même que le rôle) ; `rosterEmojis` dans `config/qg.js` permet d'en imposer un par clé de rôle.
- Modifiés : `systems/qgCommunityUpgrade.js`, `tests/qgVoiceTools.test.js`

## 62 — Panel intégré, effectif par grade, =clear et =mvvoc

- Panel entretien en composants intégrés : chaque bouton est à côté de sa fonction. Toutes les
  actions visent directement le candidat en Attente entretien du vocal ; une liste n'apparaît que
  s'il y en a plusieurs. L'ancien message du panel est remplacé une fois.
- Annonce « nouvelle recrue » envoyée dès l'acceptation (avant : jusqu'à 1 minute ou plus).
- Salon effectif : récapitulatif des grades (badge du rôle, rôle, nombre de membres) en tête,
  en composants intégrés ; les anciennes pages sont remplacées une fois.
- `=clear <nombre>` : supprime la commande et les messages précédents (1 à 100), sans réponse.
- `=mvvoc [#vocal]` : déplace tout un vocal dans le prochain vocal que l'auteur rejoint (2 min).
- Nouveaux : `systems/qgVoiceTools.js`, `tests/qgVoiceTools.test.js`. Modifiés : `systems/qgInterviews.js`,
  `systems/qgRecruitmentHub.js`, `systems/qgCommunityUpgrade.js`, `systems/qgServer.js`, tests.

## 61 — Panel recruteur direct et appel des candidats

- Le message du panel recruteur affiche directement tous les boutons, chacun décrit dans l'embed.
  Retirés : l'onglet « Entretiens et vocaux » et « Consulter les dossiers ».
- Nouveau bouton **Ping les candidats** : mentionne Attente entretien dans le salon 1562136833104547871
  et les invite à rejoindre le vocal d'attente (2 minutes minimum entre deux appels).
- **Voir candidature** et **Compte rendu** prennent directement le candidat s'il est seul dans le bureau.
- Modifiés : `systems/qgInterviews.js`, `systems/qgRecruitmentHub.js`, `tests/qgConferencesVoice.test.js`,
  `tests/qgAcceptLeaderboard.test.js`

## 60 — Rappels de communauté en MP et rattrapage

- Le rappel de bienvenue part en MP **et** dans le salon 1561157222032212059.
- Rattrapage automatique : les membres de la famille qui n'ont pas encore demandé à rejoindre la
  communauté Roblox reçoivent le rappel une fois (MP + salon, 5 au plus toutes les 10 minutes).
- Modifiés : `systems/qgInterviews.js`, `utils/qgRoblox.js`, `tests/qgAcceptLeaderboard.test.js`,
  `README-QG-ADMIN.md`

## 59 — Carte du classement et rappel de bienvenue

- `/classement` s'affiche en carte image « Journal du QG », comme `=niveau` (avatars, podium,
  « Ta position », page) ; repli sur l'embed si le rendu échoue. Nouveau : `utils/qgLeaderboardCard.js`.
- Entretien accepté depuis le panel recruteur : message dans le salon 1561157222032212059
  (tag du serveur obligatoire, demande à rejoindre la communauté Roblox avec le lien, importance
  de l'activité). Modifié : `systems/qgInterviews.js`.

## 58 — `=acp` et `/classement`

- `=acp @membre | ID | PseudoRoblox [motif]` : accepte la demande d'adhésion au groupe Roblox
  du QG (1031372038, `config/qg.js`) et donne le rang Membre confirmé.
  Doc : [README-QG-ADMIN.md](README-QG-ADMIN.md)
- `/classement [type] [periode]` : classement par niveaux, temps vocal ou messages
  (7, 30 ou 90 jours), avec pages, onglets et position personnelle.
- Nouveaux : `systems/qgAccept.js`, `systems/qgLeaderboard.js`, `commandes/classement.js`,
  `tests/qgAcceptLeaderboard.test.js`
- Modifiés : `systems/qgServer.js` (routage), `systems/qgLevels.js` (export `eligible`, panel),
  `index.js` (publication de `/classement` sur le QG), `README-QG-ADMIN.md`

## 57 — Soundboard

Doc : [sounds/README.md](sounds/README.md)

- `commandes/sound.js`, `commandes/stopsound.js`
- `systems/soundboard.js`, `utils/soundCatalog.js`
- `utils/musicVoiceGuard.js`, `utils/security.js`, `index.js`
- `sounds/demo_doux_10_secondes.wav`, `sounds/README.md`

## 56 — Grades et réunions

- `commandes/mrankup.js`, `commandes/rank.js`, `commandes/reunion.js`
- `config/ranks.js`, `config/soulSociety.js`
- `systems/prefixCommands.js`, `utils/replaceMainRank.js`, `index.js`

## 55 — Bannissements et expulsions

- `commandes/ban.js`, `commandes/kick.js`, `commandes/banlist.js`
- `utils/prefixOptions.js`

## 51 — Nettoyage et images du casino

- `commandes/clear.js`
- `systems/casino.js`, `utils/casinoImage.js`

## 49 — Casino

Doc : [CASINO-49.md](CASINO-49.md)

- `commandes/blackjack.js`, `casino.js`, `classement-casino.js`, `daily.js`,
  `mines.js`, `roulette.js`, `slots.js`, `solde.js`, `stats-casino.js`
- `systems/casino.js`, `systems/familyLife.js`, `systems/sanctionPanel.js`
- `utils/casinoCommand.js`, `utils/casinoStore.js`, `utils/security.js`
- `config/soulSociety.js`, `assets/casino/banner.png`

## 45 — Absences et réunions

Doc : [ABSENCES-REUNIONS.md](ABSENCES-REUNIONS.md)

- `commandes/absence.js`, `commandes/suivi-test.js`
- `systems/familyLife.js`, `systems/serverTagWatch.js`
- `utils/familyMeetings.js`, `utils/familyWeekly.js`,
  `utils/meetingAttendance.js`, `utils/memberAbsence.js`

## 43 — Commandes préfixe, musique et refonte générale

Docs : [COMMANDES-PREFIXE.md](COMMANDES-PREFIXE.md), [MUSIQUE.md](MUSIQUE.md)

- `commandes/` : `analyse`, `anniversaire`, `avert`, `back`, `badge`, `ban`,
  `candidature`, `del`, `delunion`, `derank`, `fintest`, `line`, `link`,
  `maintenance`, `mrankup`, `musique`, `mv`, `play`, `queue`, `rank`,
  `rollback`, `seelink`, `setupcandidature`, `setupinfos`, `setuplogs`,
  `setupstats`, `setuptpv`, `ship`, `skip`, `soulgames`, `suivi-test`,
  `surveillance`, `sync`, `test`, `unban`, `union`, `unioninfo`, `update`,
  `user`, `wanted`
- `systems/` : `candidateProfile`, `familyLife`, `foundationHelp`,
  `interviewPanel`, `lineControl`, `logs`, `loupgarouVoice`,
  `memberOnboarding`, `music`, `prefixCommands`, `recrutement`,
  `soulActivity`, `userActions`, `welcomeFollowup`
- `utils/` : `birthdayAnnouncements`, `birthdayBoard`, `birthdayConsent`,
  `familyBirthdays`, `familyWeekly`, `musicVoiceGuard`, `prefixContext`,
  `prefixOptions`, `rankHistory`, `security`, `userManagement`, `youtubeMusic`
- `scripts/install-music.cjs`, `index.js`, `package.json`, `package-lock.json`,
  `.gitignore`
