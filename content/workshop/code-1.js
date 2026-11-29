/* Taller de Kibi: semanas 1 y 2 (la caja registradora y la agenda de clientes).
   Cada proyecto son pasos encadenados: el código de un paso es el punto de partida del siguiente.
   Por paso: tests [{ in, out }] (iguales en los 4 lenguajes) y sol { python, javascript, java, cpp }.
   Las salidas usan etiquetas fijas en inglés (total:, pay:…) para que las pruebas valgan en los 4 idiomas.
   scripts/check-code.mjs ejecuta cada solución contra sus pruebas. Los textos están en text.js. */
(function (g) {
  const R = String.raw;
  const W = (g.NibbleWorkshop = g.NibbleWorkshop || { workshops: [], text: {} });
  W.workshops.push(
    { id: 'register', day: 7, projects: [
      { id: 'ticket', steps: [
        { tests: [{ in: '3\n4\n', out: 'total: 12' }, { in: '7\n1\n', out: 'total: 7' }],
          sol: {
            python: R`price = int(input())
qty = int(input())
total = price * qty
print("total:", total)`,
            javascript: R`const price = Number(prompt());
const qty = Number(prompt());
const total = price * qty;
console.log("total:", total);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int price = sc.nextInt();
        int qty = sc.nextInt();
        int total = price * qty;
        System.out.println("total: " + total);
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int price, qty;
    std::cin >> price >> qty;
    int total = price * qty;
    std::cout << "total: " << total << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '3\n4\n', out: 'total: 12\ndiscount: 0\npay: 12' }, { in: '6\n5\n', out: 'total: 30\ndiscount: 3\npay: 27' }],
          sol: {
            python: R`price = int(input())
qty = int(input())
total = price * qty
if total > 20:
    discount = total // 10
else:
    discount = 0
pay = total - discount
print("total:", total)
print("discount:", discount)
print("pay:", pay)`,
            javascript: R`const price = Number(prompt());
const qty = Number(prompt());
const total = price * qty;
let discount = 0;
if (total > 20) {
  discount = Math.floor(total / 10);
}
const pay = total - discount;
console.log("total:", total);
console.log("discount:", discount);
console.log("pay:", pay);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int price = sc.nextInt();
        int qty = sc.nextInt();
        int total = price * qty;
        int discount = 0;
        if (total > 20) {
            discount = total / 10;
        }
        int pay = total - discount;
        System.out.println("total: " + total);
        System.out.println("discount: " + discount);
        System.out.println("pay: " + pay);
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int price, qty;
    std::cin >> price >> qty;
    int total = price * qty;
    int discount = 0;
    if (total > 20) {
        discount = total / 10;
    }
    int pay = total - discount;
    std::cout << "total: " << total << "\n";
    std::cout << "discount: " << discount << "\n";
    std::cout << "pay: " << pay << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '3\n4\n20\n', out: 'total: 12\ndiscount: 0\npay: 12\nchange: 8' }, { in: '6\n5\n20\n', out: 'total: 30\ndiscount: 3\npay: 27\nmissing: 7' }],
          sol: {
            python: R`price = int(input())
qty = int(input())
total = price * qty
if total > 20:
    discount = total // 10
else:
    discount = 0
pay = total - discount
print("total:", total)
print("discount:", discount)
print("pay:", pay)
paid = int(input())
if paid >= pay:
    print("change:", paid - pay)
else:
    print("missing:", pay - paid)`,
            javascript: R`const price = Number(prompt());
const qty = Number(prompt());
const total = price * qty;
let discount = 0;
if (total > 20) {
  discount = Math.floor(total / 10);
}
const pay = total - discount;
console.log("total:", total);
console.log("discount:", discount);
console.log("pay:", pay);
const paid = Number(prompt());
if (paid >= pay) {
  console.log("change:", paid - pay);
} else {
  console.log("missing:", pay - paid);
}`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int price = sc.nextInt();
        int qty = sc.nextInt();
        int total = price * qty;
        int discount = 0;
        if (total > 20) {
            discount = total / 10;
        }
        int pay = total - discount;
        System.out.println("total: " + total);
        System.out.println("discount: " + discount);
        System.out.println("pay: " + pay);
        int paid = sc.nextInt();
        if (paid >= pay) {
            System.out.println("change: " + (paid - pay));
        } else {
            System.out.println("missing: " + (pay - paid));
        }
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int price, qty;
    std::cin >> price >> qty;
    int total = price * qty;
    int discount = 0;
    if (total > 20) {
        discount = total / 10;
    }
    int pay = total - discount;
    std::cout << "total: " << total << "\n";
    std::cout << "discount: " << discount << "\n";
    std::cout << "pay: " << pay << "\n";
    int paid;
    std::cin >> paid;
    if (paid >= pay) {
        std::cout << "change: " << paid - pay << "\n";
    } else {
        std::cout << "missing: " << pay - paid << "\n";
    }
    return 0;
}`,
          } },
      ] },
      { id: 'stock', steps: [
        { tests: [{ in: '3\n', out: 'bag 1\nbag 2\nbag 3' }, { in: '1\n', out: 'bag 1' }],
          sol: {
            python: R`n = int(input())
for i in range(1, n + 1):
    print("bag", i)`,
            javascript: R`const n = Number(prompt());
for (let i = 1; i <= n; i++) {
  console.log("bag", i);
}`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        for (int i = 1; i <= n; i++) {
            System.out.println("bag " + i);
        }
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int n;
    std::cin >> n;
    for (int i = 1; i <= n; i++) {
        std::cout << "bag " << i << "\n";
    }
    return 0;
}`,
          } },
        { tests: [{ in: '4\n', out: 'bag 1\nbag 2\nbag 3\nbox\nbag 4' }, { in: '6\n', out: 'bag 1\nbag 2\nbag 3\nbox\nbag 4\nbag 5\nbag 6\nbox' }],
          sol: {
            python: R`n = int(input())
for i in range(1, n + 1):
    print("bag", i)
    if i % 3 == 0:
        print("box")`,
            javascript: R`const n = Number(prompt());
for (let i = 1; i <= n; i++) {
  console.log("bag", i);
  if (i % 3 === 0) {
    console.log("box");
  }
}`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        for (int i = 1; i <= n; i++) {
            System.out.println("bag " + i);
            if (i % 3 == 0) {
                System.out.println("box");
            }
        }
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int n;
    std::cin >> n;
    for (int i = 1; i <= n; i++) {
        std::cout << "bag " << i << "\n";
        if (i % 3 == 0) {
            std::cout << "box\n";
        }
    }
    return 0;
}`,
          } },
        { tests: [{ in: '4\n', out: 'bag 1\nbag 2\nbag 3\nbox\nbag 4\nboxes: 1\nloose: 1' }, { in: '6\n', out: 'bag 1\nbag 2\nbag 3\nbox\nbag 4\nbag 5\nbag 6\nbox\nboxes: 2\nloose: 0' }],
          sol: {
            python: R`n = int(input())
for i in range(1, n + 1):
    print("bag", i)
    if i % 3 == 0:
        print("box")
print("boxes:", n // 3)
print("loose:", n % 3)`,
            javascript: R`const n = Number(prompt());
for (let i = 1; i <= n; i++) {
  console.log("bag", i);
  if (i % 3 === 0) {
    console.log("box");
  }
}
console.log("boxes:", Math.floor(n / 3));
console.log("loose:", n % 3);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        for (int i = 1; i <= n; i++) {
            System.out.println("bag " + i);
            if (i % 3 == 0) {
                System.out.println("box");
            }
        }
        System.out.println("boxes: " + (n / 3));
        System.out.println("loose: " + (n % 3));
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int n;
    std::cin >> n;
    for (int i = 1; i <= n; i++) {
        std::cout << "bag " << i << "\n";
        if (i % 3 == 0) {
            std::cout << "box\n";
        }
    }
    std::cout << "boxes: " << n / 3 << "\n";
    std::cout << "loose: " << n % 3 << "\n";
    return 0;
}`,
          } },
      ] },
      { id: 'offer', steps: [
        { tests: [{ in: '2\n3\n', out: 'units: 2' }, { in: '5\n7\n', out: 'units: 5' }],
          sol: {
            python: R`price = int(input())
qty = int(input())
units = qty - qty // 3
print("units:", units)`,
            javascript: R`const price = Number(prompt());
const qty = Number(prompt());
const units = qty - Math.floor(qty / 3);
console.log("units:", units);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int price = sc.nextInt();
        int qty = sc.nextInt();
        int units = qty - qty / 3;
        System.out.println("units: " + units);
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int price, qty;
    std::cin >> price >> qty;
    int units = qty - qty / 3;
    std::cout << "units: " << units << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '2\n3\n', out: 'units: 2\ntotal: 4' }, { in: '5\n7\n', out: 'units: 5\ntotal: 25' }],
          sol: {
            python: R`price = int(input())
qty = int(input())
units = qty - qty // 3
total = price * units
print("units:", units)
print("total:", total)`,
            javascript: R`const price = Number(prompt());
const qty = Number(prompt());
const units = qty - Math.floor(qty / 3);
const total = price * units;
console.log("units:", units);
console.log("total:", total);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int price = sc.nextInt();
        int qty = sc.nextInt();
        int units = qty - qty / 3;
        int total = price * units;
        System.out.println("units: " + units);
        System.out.println("total: " + total);
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int price, qty;
    std::cin >> price >> qty;
    int units = qty - qty / 3;
    int total = price * units;
    std::cout << "units: " << units << "\n";
    std::cout << "total: " << total << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '5\n7\n1\n', out: 'units: 5\ntotal: 20' }, { in: '2\n3\n1\n', out: 'units: 2\ntotal: 4' }, { in: '5\n7\n0\n', out: 'units: 5\ntotal: 25' }],
          sol: {
            python: R`price = int(input())
qty = int(input())
member = int(input())
units = qty - qty // 3
total = price * units
if member == 1 and total >= 10:
    total = total - 5
print("units:", units)
print("total:", total)`,
            javascript: R`const price = Number(prompt());
const qty = Number(prompt());
const member = Number(prompt());
const units = qty - Math.floor(qty / 3);
let total = price * units;
if (member === 1 && total >= 10) {
  total = total - 5;
}
console.log("units:", units);
console.log("total:", total);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int price = sc.nextInt();
        int qty = sc.nextInt();
        int member = sc.nextInt();
        int units = qty - qty / 3;
        int total = price * units;
        if (member == 1 && total >= 10) {
            total = total - 5;
        }
        System.out.println("units: " + units);
        System.out.println("total: " + total);
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int price, qty, member;
    std::cin >> price >> qty >> member;
    int units = qty - qty / 3;
    int total = price * units;
    if (member == 1 && total >= 10) {
        total = total - 5;
    }
    std::cout << "units: " << units << "\n";
    std::cout << "total: " << total << "\n";
    return 0;
}`,
          } },
      ] },
    ] },

    { id: 'contacts', day: 14, projects: [
      { id: 'list', steps: [
        { tests: [{ in: '3\nLeo\nAna\nMia\n', out: '1. Leo\n2. Ana\n3. Mia' }, { in: '1\nNoa\n', out: '1. Noa' }],
          sol: {
            python: R`n = int(input())
names = []
for i in range(n):
    names.append(input())
for i in range(len(names)):
    print(str(i + 1) + ". " + names[i])`,
            javascript: R`const n = Number(prompt());
const names = [];
for (let i = 0; i < n; i++) {
  names.push(prompt());
}
for (let i = 0; i < names.length; i++) {
  console.log((i + 1) + ". " + names[i]);
}`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        List<String> names = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            names.add(sc.next());
        }
        for (int i = 0; i < names.size(); i++) {
            System.out.println((i + 1) + ". " + names.get(i));
        }
    }
}`,
            cpp: R`#include <iostream>
#include <string>
#include <vector>

int main() {
    int n;
    std::cin >> n;
    std::vector<std::string> names;
    for (int i = 0; i < n; i++) {
        std::string name;
        std::cin >> name;
        names.push_back(name);
    }
    for (int i = 0; i < (int)names.size(); i++) {
        std::cout << i + 1 << ". " << names[i] << "\n";
    }
    return 0;
}`,
          } },
        { tests: [{ in: '3\nLeo\nAna\nMia\n', out: '1. Leo\n2. Ana\n3. Mia\ntotal: 3' }, { in: '1\nNoa\n', out: '1. Noa\ntotal: 1' }],
          sol: {
            python: R`n = int(input())
names = []
for i in range(n):
    names.append(input())
for i in range(len(names)):
    print(str(i + 1) + ". " + names[i])
print("total:", len(names))`,
            javascript: R`const n = Number(prompt());
const names = [];
for (let i = 0; i < n; i++) {
  names.push(prompt());
}
for (let i = 0; i < names.length; i++) {
  console.log((i + 1) + ". " + names[i]);
}
console.log("total:", names.length);`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        List<String> names = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            names.add(sc.next());
        }
        for (int i = 0; i < names.size(); i++) {
            System.out.println((i + 1) + ". " + names.get(i));
        }
        System.out.println("total: " + names.size());
    }
}`,
            cpp: R`#include <iostream>
#include <string>
#include <vector>

int main() {
    int n;
    std::cin >> n;
    std::vector<std::string> names;
    for (int i = 0; i < n; i++) {
        std::string name;
        std::cin >> name;
        names.push_back(name);
    }
    for (int i = 0; i < (int)names.size(); i++) {
        std::cout << i + 1 << ". " << names[i] << "\n";
    }
    std::cout << "total: " << names.size() << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '3\nLeo\nAna\nMia\n', out: '1. Leo\n2. Ana\n3. Mia\ntotal: 3\nsorted:\nAna\nLeo\nMia' }, { in: '1\nNoa\n', out: '1. Noa\ntotal: 1\nsorted:\nNoa' }],
          sol: {
            python: R`n = int(input())
names = []
for i in range(n):
    names.append(input())
for i in range(len(names)):
    print(str(i + 1) + ". " + names[i])
print("total:", len(names))
print("sorted:")
for name in sorted(names):
    print(name)`,
            javascript: R`const n = Number(prompt());
const names = [];
for (let i = 0; i < n; i++) {
  names.push(prompt());
}
for (let i = 0; i < names.length; i++) {
  console.log((i + 1) + ". " + names[i]);
}
console.log("total:", names.length);
console.log("sorted:");
for (const name of [...names].sort()) {
  console.log(name);
}`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        List<String> names = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            names.add(sc.next());
        }
        for (int i = 0; i < names.size(); i++) {
            System.out.println((i + 1) + ". " + names.get(i));
        }
        System.out.println("total: " + names.size());
        System.out.println("sorted:");
        List<String> sorted = new ArrayList<>(names);
        Collections.sort(sorted);
        for (String name : sorted) {
            System.out.println(name);
        }
    }
}`,
            cpp: R`#include <algorithm>
#include <iostream>
#include <string>
#include <vector>

int main() {
    int n;
    std::cin >> n;
    std::vector<std::string> names;
    for (int i = 0; i < n; i++) {
        std::string name;
        std::cin >> name;
        names.push_back(name);
    }
    for (int i = 0; i < (int)names.size(); i++) {
        std::cout << i + 1 << ". " << names[i] << "\n";
    }
    std::cout << "total: " << names.size() << "\n";
    std::cout << "sorted:\n";
    std::vector<std::string> sorted = names;
    std::sort(sorted.begin(), sorted.end());
    for (const std::string& name : sorted) {
        std::cout << name << "\n";
    }
    return 0;
}`,
          } },
      ] },
      { id: 'points', steps: [
        { tests: [{ in: '2\nAna 30\nLeo 12\nLeo\n', out: 'Leo: 12' }, { in: '1\nMia 7\nMia\n', out: 'Mia: 7' }],
          sol: {
            python: R`n = int(input())
points = {}
for i in range(n):
    name, pts = input().split()
    points[name] = int(pts)
who = input()
print(who + ":", points[who])`,
            javascript: R`const n = Number(prompt());
const points = {};
for (let i = 0; i < n; i++) {
  const [name, pts] = prompt().split(" ");
  points[name] = Number(pts);
}
const who = prompt();
console.log(who + ":", points[who]);`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> points = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            int pts = sc.nextInt();
            points.put(name, pts);
        }
        String who = sc.next();
        System.out.println(who + ": " + points.get(who));
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> points;
    for (int i = 0; i < n; i++) {
        std::string name;
        int pts;
        std::cin >> name >> pts;
        points[name] = pts;
    }
    std::string who;
    std::cin >> who;
    std::cout << who << ": " << points[who] << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '3\nAna 30\nLeo 12\nAna 5\nAna\n', out: 'Ana: 35' }, { in: '2\nAna 30\nLeo 12\nLeo\n', out: 'Leo: 12' }],
          sol: {
            python: R`n = int(input())
points = {}
for i in range(n):
    name, pts = input().split()
    points[name] = points.get(name, 0) + int(pts)
who = input()
print(who + ":", points[who])`,
            javascript: R`const n = Number(prompt());
const points = {};
for (let i = 0; i < n; i++) {
  const [name, pts] = prompt().split(" ");
  points[name] = (points[name] || 0) + Number(pts);
}
const who = prompt();
console.log(who + ":", points[who]);`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> points = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            int pts = sc.nextInt();
            points.put(name, points.getOrDefault(name, 0) + pts);
        }
        String who = sc.next();
        System.out.println(who + ": " + points.get(who));
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> points;
    for (int i = 0; i < n; i++) {
        std::string name;
        int pts;
        std::cin >> name >> pts;
        points[name] += pts;
    }
    std::string who;
    std::cin >> who;
    std::cout << who << ": " << points[who] << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '3\nAna 30\nLeo 12\nAna 5\nAna\n', out: 'Ana: 35' }, { in: '2\nAna 30\nLeo 12\nMia\n', out: 'Mia: unknown' }],
          sol: {
            python: R`n = int(input())
points = {}
for i in range(n):
    name, pts = input().split()
    points[name] = points.get(name, 0) + int(pts)
who = input()
if who in points:
    print(who + ":", points[who])
else:
    print(who + ": unknown")`,
            javascript: R`const n = Number(prompt());
const points = {};
for (let i = 0; i < n; i++) {
  const [name, pts] = prompt().split(" ");
  points[name] = (points[name] || 0) + Number(pts);
}
const who = prompt();
if (who in points) {
  console.log(who + ":", points[who]);
} else {
  console.log(who + ": unknown");
}`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> points = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            int pts = sc.nextInt();
            points.put(name, points.getOrDefault(name, 0) + pts);
        }
        String who = sc.next();
        if (points.containsKey(who)) {
            System.out.println(who + ": " + points.get(who));
        } else {
            System.out.println(who + ": unknown");
        }
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> points;
    for (int i = 0; i < n; i++) {
        std::string name;
        int pts;
        std::cin >> name >> pts;
        points[name] += pts;
    }
    std::string who;
    std::cin >> who;
    if (points.count(who) > 0) {
        std::cout << who << ": " << points[who] << "\n";
    } else {
        std::cout << who << ": unknown\n";
    }
    return 0;
}`,
          } },
      ] },
      { id: 'functions', steps: [
        { tests: [{ in: '30\n', out: 'discount: 3' }, { in: '15\n', out: 'discount: 0' }],
          sol: {
            python: R`def discount(total):
    if total > 20:
        return total // 10
    return 0

total = int(input())
print("discount:", discount(total))`,
            javascript: R`function discount(total) {
  if (total > 20) {
    return Math.floor(total / 10);
  }
  return 0;
}

const total = Number(prompt());
console.log("discount:", discount(total));`,
            java: R`import java.util.Scanner;

public class Main {
    static int discount(int total) {
        if (total > 20) {
            return total / 10;
        }
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int total = sc.nextInt();
        System.out.println("discount: " + discount(total));
    }
}`,
            cpp: R`#include <iostream>

int discount(int total) {
    if (total > 20) {
        return total / 10;
    }
    return 0;
}

int main() {
    int total;
    std::cin >> total;
    std::cout << "discount: " << discount(total) << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '2\n30\n15\n', out: 'pay: 27\npay: 15' }, { in: '1\n100\n', out: 'pay: 90' }],
          sol: {
            python: R`def discount(total):
    if total > 20:
        return total // 10
    return 0

def pay(total):
    return total - discount(total)

n = int(input())
for i in range(n):
    total = int(input())
    print("pay:", pay(total))`,
            javascript: R`function discount(total) {
  if (total > 20) {
    return Math.floor(total / 10);
  }
  return 0;
}

function pay(total) {
  return total - discount(total);
}

const n = Number(prompt());
for (let i = 0; i < n; i++) {
  const total = Number(prompt());
  console.log("pay:", pay(total));
}`,
            java: R`import java.util.Scanner;

public class Main {
    static int discount(int total) {
        if (total > 20) {
            return total / 10;
        }
        return 0;
    }

    static int pay(int total) {
        return total - discount(total);
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        for (int i = 0; i < n; i++) {
            int total = sc.nextInt();
            System.out.println("pay: " + pay(total));
        }
    }
}`,
            cpp: R`#include <iostream>

int discount(int total) {
    if (total > 20) {
        return total / 10;
    }
    return 0;
}

int pay(int total) {
    return total - discount(total);
}

int main() {
    int n;
    std::cin >> n;
    for (int i = 0; i < n; i++) {
        int total;
        std::cin >> total;
        std::cout << "pay: " << pay(total) << "\n";
    }
    return 0;
}`,
          } },
        { tests: [{ in: '2\n30\n15\n', out: 'pay: 27\npay: 15\nsum: 42' }, { in: '1\n100\n', out: 'pay: 90\nsum: 90' }],
          sol: {
            python: R`def discount(total):
    if total > 20:
        return total // 10
    return 0

def pay(total):
    return total - discount(total)

n = int(input())
paid = 0
for i in range(n):
    total = int(input())
    print("pay:", pay(total))
    paid += pay(total)
print("sum:", paid)`,
            javascript: R`function discount(total) {
  if (total > 20) {
    return Math.floor(total / 10);
  }
  return 0;
}

function pay(total) {
  return total - discount(total);
}

const n = Number(prompt());
let paid = 0;
for (let i = 0; i < n; i++) {
  const total = Number(prompt());
  console.log("pay:", pay(total));
  paid += pay(total);
}
console.log("sum:", paid);`,
            java: R`import java.util.Scanner;

public class Main {
    static int discount(int total) {
        if (total > 20) {
            return total / 10;
        }
        return 0;
    }

    static int pay(int total) {
        return total - discount(total);
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int paid = 0;
        for (int i = 0; i < n; i++) {
            int total = sc.nextInt();
            System.out.println("pay: " + pay(total));
            paid += pay(total);
        }
        System.out.println("sum: " + paid);
    }
}`,
            cpp: R`#include <iostream>

int discount(int total) {
    if (total > 20) {
        return total / 10;
    }
    return 0;
}

int pay(int total) {
    return total - discount(total);
}

int main() {
    int n;
    std::cin >> n;
    int paid = 0;
    for (int i = 0; i < n; i++) {
        int total;
        std::cin >> total;
        std::cout << "pay: " << pay(total) << "\n";
        paid += pay(total);
    }
    std::cout << "sum: " << paid << "\n";
    return 0;
}`,
          } },
      ] },
    ] },
  );
})(typeof window !== 'undefined' ? window : globalThis);
