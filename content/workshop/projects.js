/* Proyectos de Kibi. Los identificadores se guardan en los borradores y en el progreso.
   Cada fila de ejemplos contiene la entrada y las salidas sucesivas de los tres pasos. */
(function (g) {
  'use strict';
  const W = g.NibbleWorkshop;
  if (W.projectsReady) return;
  const locales = ['es', 'en', 'fr', 'it'];
  function label(key, values) {
    const translations = values.includes('|') ? values.split('|') : locales.map(() => values);
    locales.forEach((loc, i) => { W.text[loc][key] = translations[i]; });
  }
  function indent(code) { return code.split('\n').map(line => '    ' + line).join('\n'); }
  function program(lang, body) {
    if (lang === 'java') return 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n' + indent(indent(body)) + '\n    }\n}';
    if (lang === 'cpp') {
      const headers = ['iostream', ...(body.includes('std::string') ? ['string'] : []), ...['vector', 'map', 'algorithm'].filter((h, i) => body.includes(['vector<', 'map<', 'sort('][i]))];
      return headers.map(h => '#include <' + h + '>').join('\n') + '\n\nint main() {\n' + indent(body) + '\n    return 0;\n}';
    }
    return body;
  }
  // Las líneas de preparación se conservan al avanzar. La última línea muestra el resultado de cada paso.
  function project(id, day, icon, skill, title, description, examples, instructions, sources) {
    label('w.' + id, skill);
    label('p.' + id, title);
    label('p.' + id + '.d', description);
    const steps = instructions.map(([question, hint], i) => {
      label('s.' + id + '.' + i, question);
      label('s.' + id + '.' + i + '.i', hint);
      const tests = examples.map(([input, ...outputs]) => ({ in: input + '\n', out: String(outputs[i]) }));
      const sol = {};
      for (const [lang, parts] of Object.entries(sources)) {
        const body = [...parts.slice(0, i + 1).map(pair => pair[0]), parts[i][1]].filter(Boolean).join('\n');
        sol[lang] = program(lang, body);
      }
      return { tests, sol };
    });
    W.workshops.push({ id, day, icon, courses: Object.keys(sources), projects: [{ id, steps }] });
  }

  project('badge', 1, 'user', 'Consola|Console|Console|Console', 'Pase de evento|Event pass|Badge événement|Pass per eventi',
    'Imprime una acreditación con nombre, sala y turno.|Print a pass with name, room and time slot.|Imprime un badge avec nom, salle et créneau.|Stampa un pass con nome, sala e turno.',
    [['Ada\nB\n10', 'Ada', 'Ada / B', 'Ada / B / 10'], ['Lin\nC\n15', 'Lin', 'Lin / C', 'Lin / C / 15'], ['Sol\nA\n08', 'Sol', 'Sol / A', 'Sol / A / 08']],
    [
      ['Lee el nombre de la primera línea e imprímelo.|Read and print the name on the first line.|Lis et affiche le nom de la première ligne.|Leggi e stampa il nome della prima riga.',
        'Lee como texto con input(), prompt(), sc.nextLine() o std::cin según el curso.|Read text with input(), prompt(), sc.nextLine() or std::cin depending on your course.|Lis du texte avec input(), prompt(), sc.nextLine() ou std::cin selon le cours.|Leggi il testo con input(), prompt(), sc.nextLine() o std::cin in base al corso.'],
      ['Lee también la sala. Imprime nombre y sala separados por « / ».|Also read the room. Print name and room separated by “ / ”.|Lis aussi la salle. Sépare nom et salle par « / ».|Leggi anche la sala. Separa nome e sala con « / ».',
        'Añade la segunda lectura antes de imprimir.|Read the second line before printing.|Lis la deuxième ligne avant l’affichage.|Leggi la seconda riga prima di stampare.'],
      ['Añade la hora de la tercera línea con el mismo separador. Conserva los ceros iniciales.|Append the hour from line three with the same separator. Keep leading zeros.|Ajoute l’heure de la troisième ligne avec le même séparateur. Garde les zéros initiaux.|Aggiungi l’ora della terza riga con lo stesso separatore. Mantieni gli zeri iniziali.',
        'Trata la hora como texto.|Keep the hour as text.|Garde l’heure sous forme de texte.|Tratta l’ora come testo.'],
    ], {
      python: [['name = input()', 'print(name)'], ['room = input()', 'print(name + " / " + room)'], ['hour = input()', 'print(name + " / " + room + " / " + hour)']],
      javascript: [['const name = prompt();', 'console.log(name);'], ['const room = prompt();', 'console.log(name + " / " + room);'], ['const hour = prompt();', 'console.log(name + " / " + room + " / " + hour);']],
      java: [['String name = sc.nextLine();', 'System.out.println(name);'], ['String room = sc.nextLine();', 'System.out.println(name + " / " + room);'], ['String hour = sc.nextLine();', 'System.out.println(name + " / " + room + " / " + hour);']],
      cpp: [['std::string name;\nstd::getline(std::cin, name);', 'std::cout << name;'], ['std::string room;\nstd::getline(std::cin, room);', 'std::cout << name << " / " << room;'], ['std::string hour;\nstd::getline(std::cin, hour);', 'std::cout << name << " / " << room << " / " << hour;']],
    });

  project('split', 3, 'grid', 'División y resto|Division and remainder|Division et reste|Divisione e resto', 'Gastos de viaje|Trip expenses|Frais de voyage|Spese di viaggio',
    'Reparte alojamiento y transporte sin perder un céntimo.|Split lodging and travel down to the last cent.|Partage logement et transport au centime près.|Dividi alloggio e trasporto fino all’ultimo centesimo.',
    [['9000\n1001\n3', 10001, 3333, '3333 2'], ['500\n100\n2', 600, 300, '300 0'], ['0\n4\n5', 4, 0, '0 4']],
    [
      ['Lee alojamiento y transporte en céntimos, uno por línea. Muestra la suma.|Read lodging and transport in cents, one per line. Print the sum.|Lis logement et transport en centimes, un par ligne. Affiche la somme.|Leggi alloggio e trasporto in centesimi, uno per riga. Stampa la somma.',
        'Convierte ambos datos a enteros antes de sumar.|Convert both values to integers before adding.|Convertis les deux valeurs en entiers avant l’addition.|Converti i valori in interi prima di sommarli.'],
      ['Lee el número de viajeros, siempre positivo. Muestra los céntimos por persona redondeando hacia abajo.|Read the positive group size. Print cents per person rounded down.|Lis le nombre positif de voyageurs. Affiche la part en centimes arrondie vers le bas.|Leggi il numero positivo di viaggiatori. Stampa la quota in centesimi arrotondata per difetto.',
        'Usa división entera o Math.floor en JavaScript.|Use integer division or Math.floor in JavaScript.|Utilise la division entière ou Math.floor en JavaScript.|Usa la divisione intera o Math.floor in JavaScript.'],
      ['Imprime la cuota y, tras un espacio, cuántas personas deben aportar un céntimo extra.|Print the share, a space and how many people owe one extra cent.|Affiche la part puis, après un espace, le nombre de personnes qui paient un centime de plus.|Stampa la quota e, dopo uno spazio, quante persone pagano un centesimo in più.',
        'El resto (%) cuenta los céntimos que faltan.|The remainder (%) counts leftover cents.|Le reste (%) donne les centimes à répartir.|Il resto (%) indica i centesimi da distribuire.'],
    ], {
      python: [['total = int(input()) + int(input())', 'print(total)'], ['n = int(input())\nshare = total // n', 'print(share)'], ['', 'print(share, total % n)']],
      javascript: [['const total = Number(prompt()) + Number(prompt());', 'console.log(total);'], ['const n = Number(prompt());\nconst share = Math.floor(total / n);', 'console.log(share);'], ['', 'console.log(share + " " + total % n);']],
      java: [['int total = sc.nextInt() + sc.nextInt();', 'System.out.println(total);'], ['int n = sc.nextInt();\nint share = total / n;', 'System.out.println(share);'], ['', 'System.out.println(share + " " + total % n);']],
      cpp: [['int stay, ride;\nstd::cin >> stay >> ride;\nint total = stay + ride;', 'std::cout << total;'], ['int n;\nstd::cin >> n;\nint share = total / n;', 'std::cout << share;'], ['', 'std::cout << share << " " << total % n;']],
    });

  project('parcel', 5, 'map', 'Condicionales|Conditionals|Conditions|Condizioni', 'Tarifas de envío|Shipping rates|Frais de port|Tariffe di spedizione',
    'Presupuesta un paquete según peso, destino y urgencia.|Quote a parcel by weight, destination and speed.|Calcule le tarif selon le poids, la destination et le délai.|Calcola la tariffa per peso, destinazione e urgenza.',
    [['500\n1\n0', 3, 5, 5], ['501\n0\n1', 6, 6, 10], ['2000\n1\n1', 6, 8, 12], ['100\n0\n0', 3, 3, 3]],
    [
      ['Lee el peso en gramos. Muestra 3 hasta 500 g inclusive y 6 por encima.|Read grams. Print 3 up to and including 500 g and 6 above.|Lis le poids en grammes. Affiche 3 jusqu’à 500 g inclus et 6 au-delà.|Leggi il peso in grammi. Stampa 3 fino a 500 g inclusi e 6 oltre.',
        'Empieza con 3 y cambia la tarifa si el peso supera 500.|Start at 3 and change the rate above 500.|Pars de 3 et modifie le tarif au-delà de 500.|Parti da 3 e cambia tariffa sopra 500.'],
      ['Lee la zona. Suma 2 si es 1, nada si es 0. Muestra el precio.|Read the zone. Add 2 for 1, nothing for 0. Print the price.|Lis la zone. Ajoute 2 pour 1 et rien pour 0. Affiche le prix.|Leggi la zona. Aggiungi 2 per 1 e nulla per 0. Stampa il prezzo.',
        'Comprueba la zona después del peso.|Check the zone after the weight.|Vérifie la zone après le poids.|Controlla la zona dopo il peso.'],
      ['Lee la urgencia. Si vale 1 suma otros 4. Muestra la tarifa final.|Read the express flag. For 1 add another 4. Print the final rate.|Lis le code express. Pour 1 ajoute encore 4. Affiche le tarif final.|Leggi l’urgenza. Se vale 1 aggiungi altri 4. Stampa la tariffa finale.',
        'Los dos suplementos pueden acumularse.|Both surcharges can apply together.|Les deux suppléments se cumulent.|I due supplementi si sommano.'],
    ], {
      python: [['fee = 3\nif int(input()) > 500:\n    fee = 6', 'print(fee)'], ['if int(input()) == 1:\n    fee += 2', 'print(fee)'], ['if int(input()) == 1:\n    fee += 4', 'print(fee)']],
      javascript: [['let fee = 3;\nif (Number(prompt()) > 500) fee = 6;', 'console.log(fee);'], ['if (prompt() === "1") fee += 2;', 'console.log(fee);'], ['if (prompt() === "1") fee += 4;', 'console.log(fee);']],
      java: [['int fee = 3;\nif (sc.nextInt() > 500) fee = 6;', 'System.out.println(fee);'], ['if (sc.nextInt() == 1) fee += 2;', 'System.out.println(fee);'], ['if (sc.nextInt() == 1) fee += 4;', 'System.out.println(fee);']],
      cpp: [['int grams, fee = 3;\nstd::cin >> grams;\nif (grams > 500) fee = 6;', 'std::cout << fee;'], ['int zone;\nstd::cin >> zone;\nif (zone == 1) fee += 2;', 'std::cout << fee;'], ['int express;\nstd::cin >> express;\nif (express == 1) fee += 4;', 'std::cout << fee;']],
    });

  project('focus', 6, 'target', 'Bucles|Loops|Boucles|Cicli', 'Diario de estudio|Study log|Journal de révision|Diario di studio',
    'Suma sesiones y calcula cuánto falta para tu meta.|Track sessions and minutes left to your goal.|Suis tes séances et les minutes restantes.|Somma le sessioni e calcola i minuti mancanti.',
    [['3\n20\n15\n10\n60', 3, 45, 15], ['2\n40\n40\n60', 2, 80, 0], ['0\n30', 0, 0, 30], ['1\n30\n30', 1, 30, 0]],
    [
      ['Lee y muestra el número de sesiones.|Read and print the session count.|Lis et affiche le nombre de séances.|Leggi e stampa il numero di sessioni.',
        'La primera línea indica cuántas duraciones vienen después.|The first line tells you how many durations follow.|La première ligne indique combien de durées suivent.|La prima riga indica quante durate seguono.'],
      ['Lee los minutos de cada sesión, uno por línea. Muestra el total.|Read each session length in minutes, one per line. Print the total.|Lis les minutes de chaque séance, une par ligne. Affiche le total.|Leggi i minuti di ogni sessione, una per riga. Stampa il totale.',
        'Empieza en cero y suma una lectura por vuelta.|Start at zero and add one value per iteration.|Pars de zéro et ajoute une valeur par tour.|Parti da zero e aggiungi un valore per giro.'],
      ['Lee al final la meta en minutos. Muestra lo que falta o 0 si ya la alcanzaste.|Read the target minutes last. Print the shortfall or 0 if reached.|Lis enfin l’objectif en minutes. Affiche les minutes manquantes ou 0 si atteint.|Leggi infine l’obiettivo in minuti. Stampa i minuti mancanti o 0 se raggiunto.',
        'Resta el total a la meta y evita valores negativos.|Subtract the total from the goal and avoid negative values.|Retire le total de l’objectif et évite les valeurs négatives.|Sottrai il totale dall’obiettivo ed evita valori negativi.'],
    ], {
      python: [['n = int(input())', 'print(n)'], ['total = 0\nfor i in range(n):\n    total += int(input())', 'print(total)'], ['left = int(input()) - total', 'print(max(0, left))']],
      javascript: [['const n = Number(prompt());', 'console.log(n);'], ['let total = 0;\nfor (let i = 0; i < n; i++) total += Number(prompt());', 'console.log(total);'], ['const left = Number(prompt()) - total;', 'console.log(Math.max(0, left));']],
      java: [['int n = sc.nextInt();', 'System.out.println(n);'], ['int total = 0;\nfor (int i = 0; i < n; i++) total += sc.nextInt();', 'System.out.println(total);'], ['int left = sc.nextInt() - total;', 'System.out.println(Math.max(0, left));']],
      cpp: [['int n;\nstd::cin >> n;', 'std::cout << n;'], ['int total = 0;\nfor (int i = 0; i < n; i++) {\n    int minutes;\n    std::cin >> minutes;\n    total += minutes;\n}', 'std::cout << total;'], ['int goal;\nstd::cin >> goal;', 'std::cout << (goal > total ? goal - total : 0);']],
    });

  project('shifts', 8, 'cal', 'Listas e índices|Lists and indices|Listes et indices|Liste e indici', 'Turnos de guardia|Duty roster|Planning de garde|Turni di servizio',
    'Consulta una guardia y encuentra el relevo de mañana.|Look up a shift and find tomorrow’s replacement.|Consulte une garde et trouve la relève du lendemain.|Consulta un turno e trova il cambio di domani.',
    [['Ana\nIvo\nMar\n2', 'Ana', 'Ivo', 'Ivo Mar'], ['Isa\nTeo\nPau\n3', 'Isa', 'Pau', 'Pau Isa'], ['Jan\nAli\nLeo\n1', 'Jan', 'Jan', 'Jan Ali']],
    [
      ['Guarda tres nombres, uno por línea, en una lista y muestra el primero.|Store three names, one per line, in a list and print the first.|Enregistre trois prénoms, un par ligne, dans une liste et affiche le premier.|Salva tre nomi, uno per riga, in una lista e stampa il primo.',
        'El primer índice es 0.|The first index is 0.|Le premier indice est 0.|Il primo indice è 0.'],
      ['Lee el turno del 1 al 3 y muestra su nombre.|Read a shift from 1 to 3 and print its name.|Lis le numéro de garde de 1 à 3 et affiche le prénom associé.|Leggi il turno da 1 a 3 e stampa il nome corrispondente.',
        'Resta 1 para obtener el índice.|Subtract 1 to get the index.|Retire 1 pour obtenir l’indice.|Sottrai 1 per ottenere l’indice.'],
      ['Muestra el nombre actual y el siguiente separados por un espacio. Tras el tercero vuelve el primero.|Print current and next names separated by a space. Wrap back to the first after the third.|Affiche les deux prénoms, actuel et suivant, séparés par un espace. Après le troisième reviens au premier.|Stampa il nome attuale e il successivo separati da uno spazio. Dopo il terzo torna al primo.',
        'Usa el resto de dividir el siguiente índice entre 3.|Take the next index modulo 3.|Prends l’indice suivant modulo 3.|Usa l’indice successivo modulo 3.'],
    ], {
      python: [['names = [input(), input(), input()]', 'print(names[0])'], ['i = int(input()) - 1', 'print(names[i])'], ['j = (i + 1) % 3', 'print(names[i], names[j])']],
      javascript: [['const names = [prompt(), prompt(), prompt()];', 'console.log(names[0]);'], ['const i = Number(prompt()) - 1;', 'console.log(names[i]);'], ['const j = (i + 1) % 3;', 'console.log(names[i] + " " + names[j]);']],
      java: [['String[] names = {sc.nextLine(), sc.nextLine(), sc.nextLine()};', 'System.out.println(names[0]);'], ['int i = sc.nextInt() - 1;', 'System.out.println(names[i]);'], ['int j = (i + 1) % 3;', 'System.out.println(names[i] + " " + names[j]);']],
      cpp: [['std::vector<std::string> names(3);\nfor (auto& name : names) std::cin >> name;', 'std::cout << names[0];'], ['int i;\nstd::cin >> i;\ni--;', 'std::cout << names[i];'], ['int j = (i + 1) % 3;', 'std::cout << names[i] << " " << names[j];']],
    });

  project('votes', 10, 'flag', 'Claves y valores|Keys and values|Clés et valeurs|Chiavi e valori', 'Encuesta de clase|Class poll|Sondage de classe|Sondaggio in classe',
    'Cuenta votos y detecta si una propuesta tiene mayoría absoluta.|Count votes and check for an absolute majority.|Compte les votes et vérifie la majorité absolue.|Conta i voti e verifica la maggioranza assoluta.',
    [['4\nA\nB\nA\nA\nA', 2, 3, 'YES'], ['2\nA\nB\nB', 2, 1, 'NO'], ['3\nC\nC\nC\nB', 1, 0, 'NO']],
    [
      ['Lee la cantidad de votos y luego una letra por voto, una por línea. Muestra cuántas opciones distintas recibieron votos.|Read the vote count then one letter per vote on separate lines. Print how many distinct options received votes.|Lis le nombre de votes puis une lettre par ligne. Affiche le nombre de choix distincts ayant reçu des votes.|Leggi il numero di voti e una lettera per riga. Stampa quante opzioni diverse hanno ricevuto voti.',
        'Guarda un contador por letra y cuenta las claves.|Keep a counter per letter and count the keys.|Garde un compteur par lettre et compte les clés.|Usa un contatore per lettera e conta le chiavi.'],
      ['Lee una última letra y muestra sus votos, o 0 si no aparece.|Read a final letter. Print its votes or 0 if missing.|Lis une dernière lettre. Affiche ses votes ou 0 si absente.|Leggi un’ultima lettera. Stampa i suoi voti o 0 se assente.',
        'Busca la clave sin sumar otro voto.|Look up the key without casting a vote.|Cherche la clé sans ajouter de vote.|Cerca la chiave senza aggiungere un voto.'],
      ['Muestra YES si esa letra supera la mitad de los votos, o NO en otro caso.|Print YES if that letter has more than half the votes, otherwise NO.|Affiche YES si cette lettre dépasse la moitié des votes, sinon NO.|Stampa YES se la lettera supera la metà dei voti, altrimenti NO.',
        'Compara el doble de sus votos con el total.|Compare twice its votes with the total.|Compare le double de ses votes au total.|Confronta il doppio dei suoi voti con il totale.'],
    ], {
      python: [['n = int(input())\nvotes = {}\nfor i in range(n):\n    option = input()\n    votes[option] = votes.get(option, 0) + 1', 'print(len(votes))'], ['count = votes.get(input(), 0)', 'print(count)'], ['', 'print("YES" if count * 2 > n else "NO")']],
      javascript: [['const n = Number(prompt());\nconst votes = {};\nfor (let i = 0; i < n; i++) {\n    const option = prompt();\n    votes[option] = (votes[option] || 0) + 1;\n}', 'console.log(Object.keys(votes).length);'], ['const count = votes[prompt()] || 0;', 'console.log(count);'], ['', 'console.log(count * 2 > n ? "YES" : "NO");']],
      java: [['int n = sc.nextInt();\nMap<String, Integer> votes = new HashMap<>();\nfor (int i = 0; i < n; i++) {\n    String option = sc.next();\n    votes.put(option, votes.getOrDefault(option, 0) + 1);\n}', 'System.out.println(votes.size());'], ['int count = votes.getOrDefault(sc.next(), 0);', 'System.out.println(count);'], ['', 'System.out.println(count * 2 > n ? "YES" : "NO");']],
      cpp: [['int n;\nstd::cin >> n;\nstd::map<std::string, int> votes;\nfor (int i = 0; i < n; i++) {\n    std::string option;\n    std::cin >> option;\n    votes[option]++;\n}', 'std::cout << votes.size();'], ['std::string key;\nstd::cin >> key;\nint count = votes[key];', 'std::cout << count;'], ['', 'std::cout << (count * 2 > n ? "YES" : "NO");']],
    });

  project('logs', 18, 'search', 'Python · re', 'Informe de errores|Error report|Rapport d’erreurs|Rapporto errori',
    'Extrae códigos de un registro y resume los fallos del servidor.|Extract log codes and summarize server errors.|Extrais les codes d’un journal et résume les erreurs du serveur.|Estrai i codici di un registro e riassumi gli errori del server.',
    [['GET 200 POST 503 GET 503 GET 500', 4, 3, 2], ['2026 OK 200 404', 2, 0, 0], ['500 599 600 50', 3, 2, 2]],
    [
      ['Cuenta los números de tres cifras que aparecen como palabras completas en una línea.|Count standalone three-digit numbers on one line.|Compte les nombres isolés à trois chiffres sur une ligne.|Conta i numeri isolati di tre cifre su una riga.',
        'Usa re.findall con límites de palabra.|Use re.findall with word boundaries.|Utilise re.findall et des limites de mots.|Usa re.findall con confini di parola.'],
      ['Cuenta solo los códigos de 500 a 599.|Count only codes from 500 to 599.|Compte uniquement les codes de 500 à 599.|Conta solo i codici da 500 a 599.',
        'Filtra por el primer carácter.|Filter by the first character.|Filtre sur le premier caractère.|Filtra per il primo carattere.'],
      ['Cuenta los códigos de error 5xx distintos.|Count distinct 5xx error codes.|Compte les codes 5xx distincts.|Conta i codici 5xx distinti.',
        'Un conjunto elimina duplicados.|A set removes duplicates.|Un ensemble élimine les doublons.|Un insieme elimina i duplicati.'],
    ], { python: [['import re\ncodes = re.findall(r"\\b\\d{3}\\b", input())', 'print(len(codes))'], ['errors = [code for code in codes if code.startswith("5")]', 'print(len(errors))'], ['', 'print(len(set(errors)))']] });

  project('rental', 23, 'book', 'Python · dataclass', 'Préstamo de material|Equipment loans|Prêt de matériel|Prestito attrezzature',
    'Controla las existencias y las solicitudes pendientes.|Track stock and unfulfilled requests.|Suis le stock et les demandes en attente.|Controlla scorte e richieste in attesa.',
    [['8\n3\n7', 8, 5, 2], ['4\n4\n0', 4, 0, 0], ['12\n2\n3', 12, 10, 0]],
    [
      ['Crea una dataclass con las unidades totales de la primera línea e imprímelas.|Make a dataclass with the total units on line one and print them.|Crée une dataclass avec le total de la première ligne et affiche-le.|Crea una dataclass con il totale della prima riga e stampalo.',
        'Importa dataclass desde dataclasses.|Import dataclass from dataclasses.|Importe dataclass depuis dataclasses.|Importa dataclass da dataclasses.'],
      ['Lee las unidades prestadas y muestra las disponibles.|Read the loaned units and print available units.|Lis les unités prêtées et affiche les unités disponibles.|Leggi le unità in prestito e stampa quelle disponibili.',
        'Añade un método que reste los préstamos al total.|Add a method subtracting loans from the total.|Ajoute une méthode qui déduit les prêts du total.|Aggiungi un metodo che sottrae i prestiti dal totale.'],
      ['Lee una solicitud y muestra cuántas unidades quedarán pendientes.|Read a request and print how many units must wait.|Lis une demande et affiche les unités en attente.|Leggi una richiesta e stampa le unità in attesa.',
        'La cantidad pendiente nunca es negativa.|Pending units cannot be negative.|Le nombre en attente reste positif ou nul.|Le unità in attesa non sono mai negative.'],
    ], { python: [['from dataclasses import dataclass\n\n@dataclass\nclass Equipment:\n    total: int', 'item = Equipment(int(input()))\nprint(item.total)'], ['    def available(self, loans):\n        return self.total - loans\n\nitem = Equipment(int(input()))\nfree = item.available(int(input()))', 'print(free)'], ['request = int(input())', 'print(max(0, request - free))']] });

  project('playlist', 18, 'sound', 'JavaScript · JSON', 'Lista de reproducción|Playlist|Liste de lecture|Playlist',
    'Importa canciones y calcula la duración de tu selección.|Import tracks and time your selection.|Importe des morceaux et calcule la durée de ta sélection.|Importa brani e calcola la durata della selezione.',
    [['[{"s":60,"on":true},{"s":70,"on":false},{"s":15,"on":true}]', 3, 2, 75], ['[]', 0, 0, 0], ['[{"s":240,"on":false}]', 1, 0, 0]],
    [
      ['Lee una lista JSON de canciones y muestra su tamaño.|Read a JSON track list and print its length.|Lis une liste JSON de morceaux et affiche sa taille.|Leggi una lista JSON di brani e stampa la lunghezza.',
        'Convierte el texto con JSON.parse.|Convert the text with JSON.parse.|Convertis le texte avec JSON.parse.|Converti il testo con JSON.parse.'],
      ['Cuenta solo canciones con on igual a true.|Count only tracks with on set to true.|Compte les morceaux dont on vaut true.|Conta solo i brani con on uguale a true.',
        'Usa filter antes de medir la longitud.|Use filter before checking length.|Utilise filter avant de mesurer la taille.|Usa filter prima di leggere la lunghezza.'],
      ['Suma los segundos del campo s de las seleccionadas. Muestra 0 si no hay ninguna.|Sum the s field of selected tracks in seconds. Print 0 if empty.|Additionne les secondes du champ s des morceaux choisis. Affiche 0 si aucun.|Somma i secondi del campo s dei brani scelti. Stampa 0 se vuoto.',
        'Da a reduce un acumulador inicial de 0.|Give reduce a starting value of 0.|Donne à reduce une valeur initiale de 0.|Inizia reduce con 0.'],
    ], { javascript: [['const tracks = JSON.parse(prompt());', 'console.log(tracks.length);'], ['const active = tracks.filter(track => track.on);', 'console.log(active.length);'], ['const seconds = active.reduce((sum, track) => sum + track.s, 0);', 'console.log(seconds);']] });

  project('booking', 22, 'cal', 'JavaScript · class', 'Reserva de plazas|Seat reservations|Réservation de places|Prenotazione posti',
    'Gestiona aforo, reservas y cancelaciones de una sala.|Handle room capacity, bookings and cancellations.|Gère capacité, réservations et annulations.|Gestisci capienza, prenotazioni e cancellazioni.',
    [['20\n15\n3', 20, 5, 8], ['5\n6\n0', 5, 5, 5], ['5\n5\n5', 5, 0, 5]],
    [
      ['Lee el aforo, crea una sala con ese número de plazas libres y muéstralo.|Read capacity, create a room with that many free seats and print it.|Lis la capacité, crée une salle avec autant de places libres et affiche ce nombre.|Leggi la capienza, crea una sala con altrettanti posti liberi e stampali.',
        'Inicializa this.free en el constructor.|Initialize this.free in the constructor.|Initialise this.free dans le constructeur.|Inizializza this.free nel costruttore.'],
      ['Lee una reserva. Acéptala solo si cabe entera y muestra las plazas libres.|Read a booking. Accept only if the entire group fits and print free seats.|Lis une réservation. Accepte le groupe entier ou personne et affiche les places libres.|Leggi una prenotazione. Accetta solo il gruppo intero e stampa i posti liberi.',
        'Añade un método que compruebe el aforo antes de restar.|Add a method checking capacity before subtracting.|Ajoute une méthode qui vérifie la capacité avant de soustraire.|Aggiungi un metodo che verifica la capienza prima di sottrarre.'],
      ['Lee cuántas plazas reservadas se cancelan y muestra las plazas libres finales.|Read the number of booked seats cancelled and print final free seats.|Lis le nombre de places annulées et affiche les places libres finales.|Leggi quanti posti prenotati vengono annullati e stampa i posti liberi finali.',
        'Devuelve las plazas a la misma instancia.|Return seats to the same instance.|Rends les places à la même instance.|Restituisci i posti alla stessa istanza.'],
    ], { javascript: [['class Room {\n    constructor(capacity) { this.free = capacity; }', '}\nconst room = new Room(Number(prompt()));\nconsole.log(room.free);'], ['    book(n) { if (n <= this.free) this.free -= n; }\n}\nconst room = new Room(Number(prompt()));\nroom.book(Number(prompt()));', 'console.log(room.free);'], ['room.free += Number(prompt());', 'console.log(room.free);']] });

  project('library', 19, 'book', 'Java · LocalDate', 'Biblioteca de aula|Class library|Bibliothèque de classe|Biblioteca di classe',
    'Calcula la fecha de devolución y los días de retraso.|Find a due date and days overdue.|Calcule la date de retour et les jours de retard.|Calcola la scadenza e i giorni di ritardo.',
    [['2024-02-28\n2\n2024-03-04', '2024-02-28', '2024-03-01', 3], ['2025-12-30\n3\n2026-01-01', '2025-12-30', '2026-01-02', 0], ['2026-05-01\n7\n2026-05-08', '2026-05-01', '2026-05-08', 0]],
    [
      ['Lee la fecha del préstamo en formato ISO y muéstrala.|Read and print the ISO loan date.|Lis et affiche la date du prêt au format ISO.|Leggi e stampa la data del prestito in formato ISO.',
        'Usa java.time.LocalDate.parse.|Use java.time.LocalDate.parse.|Utilise java.time.LocalDate.parse.|Usa java.time.LocalDate.parse.'],
      ['Lee el plazo en días y muestra la fecha límite.|Read the loan period in days and print the due date.|Lis la durée en jours et affiche la date limite.|Leggi la durata in giorni e stampa la scadenza.',
        'plusDays gestiona los cambios de mes.|plusDays handles month boundaries.|plusDays gère les changements de mois.|plusDays gestisce i cambi di mese.'],
      ['Lee la fecha real de devolución. Muestra los días de retraso o 0.|Read the actual return date. Print days overdue or 0.|Lis la date de retour réelle. Affiche le retard en jours ou 0.|Leggi la data di restituzione. Stampa i giorni di ritardo o 0.',
        'Resta las fechas convertidas con toEpochDay().|Subtract dates converted with toEpochDay().|Soustrais les dates converties avec toEpochDay().|Sottrai le date convertite con toEpochDay().'],
    ], { java: [['java.time.LocalDate start = java.time.LocalDate.parse(sc.next());', 'System.out.println(start);'], ['java.time.LocalDate due = start.plusDays(sc.nextInt());', 'System.out.println(due);'], ['java.time.LocalDate end = java.time.LocalDate.parse(sc.next());', 'System.out.println(Math.max(0, end.toEpochDay() - due.toEpochDay()));']] });

  project('routes', 23, 'map', 'Java · Stream', 'Buscador de rutas|Route finder|Recherche de trajets|Ricerca percorsi',
    'Filtra trayectos por duración y elige el más rápido.|Filter trips by duration and pick the fastest.|Filtre les trajets par durée et choisis le plus rapide.|Filtra i percorsi per durata e scegli il più veloce.',
    [['25\n15\n30\n25', 30, 2, 15], ['11\n15\n12\n10', 15, 0, -1], ['8\n8\n8\n8', 8, 3, 8]],
    [
      ['Lee tres duraciones en minutos y muestra la mayor.|Read three durations in minutes and print the longest.|Lis trois durées en minutes et affiche la plus longue.|Leggi tre durate in minuti e stampa la maggiore.',
        'Construye un array y usa Arrays.stream con max.|Build an array and use Arrays.stream with max.|Crée un tableau et utilise Arrays.stream avec max.|Crea un array e usa Arrays.stream con max.'],
      ['Lee el tiempo disponible y cuenta las rutas que no lo superan.|Read available time and count trips within that limit.|Lis le temps disponible et compte les trajets qui le respectent.|Leggi il tempo disponibile e conta i percorsi entro il limite.',
        'Encadena filter y count.|Chain filter and count.|Enchaîne filter et count.|Combina filter e count.'],
      ['Muestra el tiempo mínimo entre las válidas, o -1 si ninguna sirve.|Print the shortest valid time or -1 if none fits.|Affiche la durée minimale valide ou -1 si aucune ne convient.|Stampa la durata minima valida o -1 se nessuna va bene.',
        'Combina min y orElse.|Combine min and orElse.|Combine min et orElse.|Combina min e orElse.'],
    ], { java: [['int[] times = {sc.nextInt(), sc.nextInt(), sc.nextInt()};', 'System.out.println(Arrays.stream(times).max().getAsInt());'], ['int limit = sc.nextInt();', 'System.out.println(Arrays.stream(times).filter(t -> t <= limit).count());'], ['int best = Arrays.stream(times).filter(t -> t <= limit).min().orElse(-1);', 'System.out.println(best);']] });

  project('meter', 16, 'bolt', 'C++ · struct', 'Contador eléctrico|Electricity meter|Compteur électrique|Contatore elettrico',
    'Convierte dos lecturas del contador en un coste de consumo.|Turn two meter readings into a usage cost.|Calcule le coût à partir de deux relevés.|Ricava il costo da due letture del contatore.',
    [['120\n135\n20', 120, 15, 300], ['5\n5\n10', 5, 0, 0], ['0\n1024\n15', 0, 1024, 15360]],
    [
      ['Crea un struct para dos lecturas en kWh. Lee y muestra la inicial.|Create a struct for two readings in kWh. Read and print the first.|Crée une struct pour deux relevés en kWh. Lis et affiche le premier.|Crea una struct per due letture in kWh. Leggi e stampa la prima.',
        'Usa dos campos enteros.|Use two integer fields.|Utilise deux champs entiers.|Usa due campi interi.'],
      ['Lee la lectura final y muestra el consumo.|Read the final reading and print usage.|Lis le relevé final et affiche la consommation.|Leggi il valore finale e stampa il consumo.',
        'Resta los campos del mismo objeto.|Subtract the fields of the same object.|Soustrais les champs du même objet.|Sottrai i campi dello stesso oggetto.'],
      ['Lee el precio en céntimos por kWh y muestra el coste en céntimos.|Read cents per kWh and print the cost in cents.|Lis le prix en centimes par kWh et affiche le coût en centimes.|Leggi i centesimi per kWh e stampa il costo in centesimi.',
        'Multiplica el consumo por el precio unitario.|Multiply usage by the unit price.|Multiplie la consommation par le tarif unitaire.|Moltiplica il consumo per il prezzo unitario.'],
    ], { cpp: [['struct Meter { int start, end; };\nMeter meter{};\nstd::cin >> meter.start;', 'std::cout << meter.start;'], ['std::cin >> meter.end;\nint usage = meter.end - meter.start;', 'std::cout << usage;'], ['int price;\nstd::cin >> price;', 'std::cout << usage * price;']] });

  project('race', 24, 'trophy', 'C++ · STL', 'Cronómetro de carrera|Race timer|Chronomètre de course|Cronometro di gara',
    'Ordena tiempos y mide la distancia al podio.|Rank finish times and measure the podium gap.|Classe les temps et mesure l’écart du podium.|Ordina i tempi e misura il distacco dal podio.',
    [['4\n60\n42\n48\n55', 4, 42, 13], ['3\n45\n45\n45', 3, 45, 0], ['5\n100\n99\n10\n20\n30', 5, 10, 20]],
    [
      ['Lee la cantidad de corredores (mínimo tres), luego sus tiempos en segundos. Muestra el tamaño del vector.|Read the runner count (at least three), then times in seconds. Print vector size.|Lis le nombre de coureurs (trois minimum) puis leurs temps en secondes. Affiche la taille du vecteur.|Leggi il numero di corridori (almeno tre), poi i tempi in secondi. Stampa la dimensione del vettore.',
        'Usa un vector de enteros y un bucle por referencia.|Use an integer vector and a loop by reference.|Utilise un vecteur d’entiers et une boucle par référence.|Usa un vettore di interi e un ciclo per riferimento.'],
      ['Ordena los tiempos y muestra el más rápido.|Sort the times and print the fastest.|Trie les temps et affiche le meilleur.|Ordina i tempi e stampa il migliore.',
        'Usa std::sort de algorithm con begin y end.|Use std::sort from algorithm with begin and end.|Utilise std::sort de algorithm avec begin et end.|Usa std::sort di algorithm con begin ed end.'],
      ['Muestra los segundos entre el primero y el tercero.|Print the gap in seconds between first and third.|Affiche l’écart en secondes entre le premier et le troisième.|Stampa il distacco in secondi tra primo e terzo.',
        'El tercero está en el índice 2, incluso si hay empates.|Third place is at index 2 even with ties.|Le troisième est à l’indice 2 même en cas d’égalité.|Il terzo è all’indice 2 anche in caso di parità.'],
    ], { cpp: [['int n;\nstd::cin >> n;\nstd::vector<int> times(n);\nfor (int& t : times) std::cin >> t;', 'std::cout << times.size();'], ['std::sort(times.begin(), times.end());', 'std::cout << times.front();'], ['', 'std::cout << times[2] - times[0];']] });
  W.projectsReady = true;
})(typeof window !== 'undefined' ? window : globalThis);
