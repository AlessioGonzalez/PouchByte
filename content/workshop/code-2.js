/* Taller de Kibi: semanas 3 y 4 (el informe de ventas y la tienda completa). Mismo formato que code-1.js. */
(function (g) {
  const R = String.raw;
  const W = (g.NibbleWorkshop = g.NibbleWorkshop || { workshops: [], text: {} });
  W.workshops.push(
    { id: 'report', day: 21, projects: [
      { id: 'day', steps: [
        { tests: [{ in: '3\n5\n12\n7\n', out: 'total: 24\nmax: 12' }, { in: '1\n4\n', out: 'total: 4\nmax: 4' }],
          sol: {
            python: R`n = int(input())
total = 0
best = 0
for i in range(n):
    sale = int(input())
    total += sale
    if i == 0 or sale > best:
        best = sale
print("total:", total)
print("max:", best)`,
            javascript: R`const n = Number(prompt());
let total = 0;
let best = 0;
for (let i = 0; i < n; i++) {
  const sale = Number(prompt());
  total += sale;
  if (i === 0 || sale > best) {
    best = sale;
  }
}
console.log("total:", total);
console.log("max:", best);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int total = 0;
        int best = 0;
        for (int i = 0; i < n; i++) {
            int sale = sc.nextInt();
            total += sale;
            if (i == 0 || sale > best) {
                best = sale;
            }
        }
        System.out.println("total: " + total);
        System.out.println("max: " + best);
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int n;
    std::cin >> n;
    int total = 0;
    int best = 0;
    for (int i = 0; i < n; i++) {
        int sale;
        std::cin >> sale;
        total += sale;
        if (i == 0 || sale > best) {
            best = sale;
        }
    }
    std::cout << "total: " << total << "\n";
    std::cout << "max: " << best << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '3\n5\n12\n7\n', out: 'total: 24\nmax: 12\navg: 8' }, { in: '0\n', out: 'no sales' }],
          sol: {
            python: R`n = int(input())
total = 0
best = 0
for i in range(n):
    sale = int(input())
    total += sale
    if i == 0 or sale > best:
        best = sale
if n == 0:
    print("no sales")
else:
    print("total:", total)
    print("max:", best)
    print("avg:", total // n)`,
            javascript: R`const n = Number(prompt());
let total = 0;
let best = 0;
for (let i = 0; i < n; i++) {
  const sale = Number(prompt());
  total += sale;
  if (i === 0 || sale > best) {
    best = sale;
  }
}
if (n === 0) {
  console.log("no sales");
} else {
  console.log("total:", total);
  console.log("max:", best);
  console.log("avg:", Math.floor(total / n));
}`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int total = 0;
        int best = 0;
        for (int i = 0; i < n; i++) {
            int sale = sc.nextInt();
            total += sale;
            if (i == 0 || sale > best) {
                best = sale;
            }
        }
        if (n == 0) {
            System.out.println("no sales");
        } else {
            System.out.println("total: " + total);
            System.out.println("max: " + best);
            System.out.println("avg: " + (total / n));
        }
    }
}`,
            cpp: R`#include <iostream>

int main() {
    int n;
    std::cin >> n;
    int total = 0;
    int best = 0;
    for (int i = 0; i < n; i++) {
        int sale;
        std::cin >> sale;
        total += sale;
        if (i == 0 || sale > best) {
            best = sale;
        }
    }
    if (n == 0) {
        std::cout << "no sales\n";
    } else {
        std::cout << "total: " << total << "\n";
        std::cout << "max: " << best << "\n";
        std::cout << "avg: " << total / n << "\n";
    }
    return 0;
}`,
          } },
        { tests: [{ in: '3\n5\n12\n7\n', out: 'total: 24\nmax: 12\navg: 8\nabove: 1' }, { in: '4\n10\n10\n10\n10\n', out: 'total: 40\nmax: 10\navg: 10\nabove: 0' }, { in: '0\n', out: 'no sales' }],
          sol: {
            python: R`n = int(input())
sales = []
for i in range(n):
    sales.append(int(input()))
if n == 0:
    print("no sales")
else:
    total = sum(sales)
    avg = total // n
    above = 0
    for sale in sales:
        if sale > avg:
            above += 1
    print("total:", total)
    print("max:", max(sales))
    print("avg:", avg)
    print("above:", above)`,
            javascript: R`const n = Number(prompt());
const sales = [];
for (let i = 0; i < n; i++) {
  sales.push(Number(prompt()));
}
if (n === 0) {
  console.log("no sales");
} else {
  const total = sales.reduce((sum, sale) => sum + sale, 0);
  const avg = Math.floor(total / n);
  let above = 0;
  for (const sale of sales) {
    if (sale > avg) {
      above++;
    }
  }
  console.log("total:", total);
  console.log("max:", Math.max(...sales));
  console.log("avg:", avg);
  console.log("above:", above);
}`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        List<Integer> sales = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            sales.add(sc.nextInt());
        }
        if (n == 0) {
            System.out.println("no sales");
        } else {
            int total = 0;
            int best = sales.get(0);
            for (int sale : sales) {
                total += sale;
                if (sale > best) {
                    best = sale;
                }
            }
            int avg = total / n;
            int above = 0;
            for (int sale : sales) {
                if (sale > avg) {
                    above++;
                }
            }
            System.out.println("total: " + total);
            System.out.println("max: " + best);
            System.out.println("avg: " + avg);
            System.out.println("above: " + above);
        }
    }
}`,
            cpp: R`#include <iostream>
#include <vector>

int main() {
    int n;
    std::cin >> n;
    std::vector<int> sales;
    for (int i = 0; i < n; i++) {
        int sale;
        std::cin >> sale;
        sales.push_back(sale);
    }
    if (n == 0) {
        std::cout << "no sales\n";
    } else {
        int total = 0;
        int best = sales[0];
        for (int sale : sales) {
            total += sale;
            if (sale > best) {
                best = sale;
            }
        }
        int avg = total / n;
        int above = 0;
        for (int sale : sales) {
            if (sale > avg) {
                above++;
            }
        }
        std::cout << "total: " << total << "\n";
        std::cout << "max: " << best << "\n";
        std::cout << "avg: " << avg << "\n";
        std::cout << "above: " << above << "\n";
    }
    return 0;
}`,
          } },
      ] },
      { id: 'products', steps: [
        { tests: [{ in: '4\nseeds 3\nnuts 2\nseeds 4\ncorn 1\n', out: 'corn: 1\nnuts: 2\nseeds: 7' }, { in: '1\nnuts 5\n', out: 'nuts: 5' }],
          sol: {
            python: R`n = int(input())
qty = {}
for i in range(n):
    name, q = input().split()
    qty[name] = qty.get(name, 0) + int(q)
for name in sorted(qty):
    print(name + ":", qty[name])`,
            javascript: R`const n = Number(prompt());
const qty = {};
for (let i = 0; i < n; i++) {
  const [name, q] = prompt().split(" ");
  qty[name] = (qty[name] || 0) + Number(q);
}
for (const name of Object.keys(qty).sort()) {
  console.log(name + ":", qty[name]);
}`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> qty = new TreeMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            int q = sc.nextInt();
            qty.put(name, qty.getOrDefault(name, 0) + q);
        }
        for (String name : qty.keySet()) {
            System.out.println(name + ": " + qty.get(name));
        }
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> qty;
    for (int i = 0; i < n; i++) {
        std::string name;
        int q;
        std::cin >> name >> q;
        qty[name] += q;
    }
    for (const auto& item : qty) {
        std::cout << item.first << ": " << item.second << "\n";
    }
    return 0;
}`,
          } },
        { tests: [{ in: '4\nseeds 3\nnuts 2\nseeds 4\ncorn 1\n', out: 'corn: 1\nnuts: 2\nseeds: 7\nbest: seeds' }, { in: '2\nnuts 2\ncorn 2\n', out: 'corn: 2\nnuts: 2\nbest: corn' }],
          sol: {
            python: R`n = int(input())
qty = {}
for i in range(n):
    name, q = input().split()
    qty[name] = qty.get(name, 0) + int(q)
best = ""
best_qty = -1
for name in sorted(qty):
    print(name + ":", qty[name])
    if qty[name] > best_qty:
        best = name
        best_qty = qty[name]
print("best:", best)`,
            javascript: R`const n = Number(prompt());
const qty = {};
for (let i = 0; i < n; i++) {
  const [name, q] = prompt().split(" ");
  qty[name] = (qty[name] || 0) + Number(q);
}
let best = "";
let bestQty = -1;
for (const name of Object.keys(qty).sort()) {
  console.log(name + ":", qty[name]);
  if (qty[name] > bestQty) {
    best = name;
    bestQty = qty[name];
  }
}
console.log("best:", best);`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> qty = new TreeMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            int q = sc.nextInt();
            qty.put(name, qty.getOrDefault(name, 0) + q);
        }
        String best = "";
        int bestQty = -1;
        for (String name : qty.keySet()) {
            System.out.println(name + ": " + qty.get(name));
            if (qty.get(name) > bestQty) {
                best = name;
                bestQty = qty.get(name);
            }
        }
        System.out.println("best: " + best);
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> qty;
    for (int i = 0; i < n; i++) {
        std::string name;
        int q;
        std::cin >> name >> q;
        qty[name] += q;
    }
    std::string best = "";
    int bestQty = -1;
    for (const auto& item : qty) {
        std::cout << item.first << ": " << item.second << "\n";
        if (item.second > bestQty) {
            best = item.first;
            bestQty = item.second;
        }
    }
    std::cout << "best: " << best << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '4\nseeds 3\nnuts 2\nseeds 4\ncorn 1\n', out: 'corn: 1\nnuts: 2\nseeds: 7\nbest: seeds\ncorn *\nnuts **\nseeds *******' }, { in: '2\nnuts 2\ncorn 2\n', out: 'corn: 2\nnuts: 2\nbest: corn\ncorn **\nnuts **' }],
          sol: {
            python: R`n = int(input())
qty = {}
for i in range(n):
    name, q = input().split()
    qty[name] = qty.get(name, 0) + int(q)
best = ""
best_qty = -1
for name in sorted(qty):
    print(name + ":", qty[name])
    if qty[name] > best_qty:
        best = name
        best_qty = qty[name]
print("best:", best)
for name in sorted(qty):
    print(name + " " + "*" * qty[name])`,
            javascript: R`const n = Number(prompt());
const qty = {};
for (let i = 0; i < n; i++) {
  const [name, q] = prompt().split(" ");
  qty[name] = (qty[name] || 0) + Number(q);
}
let best = "";
let bestQty = -1;
for (const name of Object.keys(qty).sort()) {
  console.log(name + ":", qty[name]);
  if (qty[name] > bestQty) {
    best = name;
    bestQty = qty[name];
  }
}
console.log("best:", best);
for (const name of Object.keys(qty).sort()) {
  console.log(name + " " + "*".repeat(qty[name]));
}`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> qty = new TreeMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            int q = sc.nextInt();
            qty.put(name, qty.getOrDefault(name, 0) + q);
        }
        String best = "";
        int bestQty = -1;
        for (String name : qty.keySet()) {
            System.out.println(name + ": " + qty.get(name));
            if (qty.get(name) > bestQty) {
                best = name;
                bestQty = qty.get(name);
            }
        }
        System.out.println("best: " + best);
        for (String name : qty.keySet()) {
            System.out.println(name + " " + "*".repeat(qty.get(name)));
        }
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> qty;
    for (int i = 0; i < n; i++) {
        std::string name;
        int q;
        std::cin >> name >> q;
        qty[name] += q;
    }
    std::string best = "";
    int bestQty = -1;
    for (const auto& item : qty) {
        std::cout << item.first << ": " << item.second << "\n";
        if (item.second > bestQty) {
            best = item.first;
            bestQty = item.second;
        }
    }
    std::cout << "best: " << best << "\n";
    for (const auto& item : qty) {
        std::cout << item.first << " " << std::string(item.second, '*') << "\n";
    }
    return 0;
}`,
          } },
      ] },
      { id: 'clean', steps: [
        { tests: [{ in: '4\n5\nabc\n7\n2x\n', out: 'sum: 12\nbad: 2' }, { in: '2\n1\n2\n', out: 'sum: 3\nbad: 0' }],
          sol: {
            python: R`n = int(input())
total = 0
bad = 0
for i in range(n):
    text = input()
    try:
        total += int(text)
    except ValueError:
        bad += 1
print("sum:", total)
print("bad:", bad)`,
            javascript: R`const n = Number(prompt());
let total = 0;
let bad = 0;
for (let i = 0; i < n; i++) {
  const text = prompt().trim();
  if (/^-?\d+$/.test(text)) {
    total += Number(text);
  } else {
    bad++;
  }
}
console.log("sum:", total);
console.log("bad:", bad);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int total = 0;
        int bad = 0;
        for (int i = 0; i < n; i++) {
            String text = sc.next();
            try {
                total += Integer.parseInt(text);
            } catch (NumberFormatException e) {
                bad++;
            }
        }
        System.out.println("sum: " + total);
        System.out.println("bad: " + bad);
    }
}`,
            cpp: R`#include <iostream>
#include <string>

bool isInt(const std::string& s) {
    std::size_t i = (!s.empty() && s[0] == '-') ? 1 : 0;
    if (i == s.size()) {
        return false;
    }
    for (; i < s.size(); i++) {
        if (s[i] < '0' || s[i] > '9') {
            return false;
        }
    }
    return true;
}

int main() {
    int n;
    std::cin >> n;
    int total = 0;
    int bad = 0;
    for (int i = 0; i < n; i++) {
        std::string text;
        std::cin >> text;
        if (isInt(text)) {
            total += std::stoi(text);
        } else {
            bad++;
        }
    }
    std::cout << "sum: " << total << "\n";
    std::cout << "bad: " << bad << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '4\n5\n-3\n7\nabc\n', out: 'sum: 12\nbad: 2' }, { in: '4\n5\nabc\n7\n2x\n', out: 'sum: 12\nbad: 2' }],
          sol: {
            python: R`n = int(input())
total = 0
bad = 0
for i in range(n):
    text = input()
    try:
        value = int(text)
    except ValueError:
        bad += 1
        continue
    if value < 0:
        bad += 1
    else:
        total += value
print("sum:", total)
print("bad:", bad)`,
            javascript: R`const n = Number(prompt());
let total = 0;
let bad = 0;
for (let i = 0; i < n; i++) {
  const text = prompt().trim();
  if (/^-?\d+$/.test(text) && Number(text) >= 0) {
    total += Number(text);
  } else {
    bad++;
  }
}
console.log("sum:", total);
console.log("bad:", bad);`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int total = 0;
        int bad = 0;
        for (int i = 0; i < n; i++) {
            String text = sc.next();
            try {
                int value = Integer.parseInt(text);
                if (value < 0) {
                    bad++;
                } else {
                    total += value;
                }
            } catch (NumberFormatException e) {
                bad++;
            }
        }
        System.out.println("sum: " + total);
        System.out.println("bad: " + bad);
    }
}`,
            cpp: R`#include <iostream>
#include <string>

bool isInt(const std::string& s) {
    std::size_t i = (!s.empty() && s[0] == '-') ? 1 : 0;
    if (i == s.size()) {
        return false;
    }
    for (; i < s.size(); i++) {
        if (s[i] < '0' || s[i] > '9') {
            return false;
        }
    }
    return true;
}

int main() {
    int n;
    std::cin >> n;
    int total = 0;
    int bad = 0;
    for (int i = 0; i < n; i++) {
        std::string text;
        std::cin >> text;
        if (isInt(text) && std::stoi(text) >= 0) {
            total += std::stoi(text);
        } else {
            bad++;
        }
    }
    std::cout << "sum: " << total << "\n";
    std::cout << "bad: " << bad << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '4\n5\n-3\n7\nabc\n', out: 'sum: 12\nbad: 2\nok: 50%' }, { in: '3\n1\n2\n3\n', out: 'sum: 6\nbad: 0\nok: 100%' }],
          sol: {
            python: R`n = int(input())
total = 0
bad = 0
for i in range(n):
    text = input()
    try:
        value = int(text)
    except ValueError:
        bad += 1
        continue
    if value < 0:
        bad += 1
    else:
        total += value
print("sum:", total)
print("bad:", bad)
print("ok: " + str((n - bad) * 100 // n) + "%")`,
            javascript: R`const n = Number(prompt());
let total = 0;
let bad = 0;
for (let i = 0; i < n; i++) {
  const text = prompt().trim();
  if (/^-?\d+$/.test(text) && Number(text) >= 0) {
    total += Number(text);
  } else {
    bad++;
  }
}
console.log("sum:", total);
console.log("bad:", bad);
console.log("ok: " + Math.floor((n - bad) * 100 / n) + "%");`,
            java: R`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int total = 0;
        int bad = 0;
        for (int i = 0; i < n; i++) {
            String text = sc.next();
            try {
                int value = Integer.parseInt(text);
                if (value < 0) {
                    bad++;
                } else {
                    total += value;
                }
            } catch (NumberFormatException e) {
                bad++;
            }
        }
        System.out.println("sum: " + total);
        System.out.println("bad: " + bad);
        System.out.println("ok: " + ((n - bad) * 100 / n) + "%");
    }
}`,
            cpp: R`#include <iostream>
#include <string>

bool isInt(const std::string& s) {
    std::size_t i = (!s.empty() && s[0] == '-') ? 1 : 0;
    if (i == s.size()) {
        return false;
    }
    for (; i < s.size(); i++) {
        if (s[i] < '0' || s[i] > '9') {
            return false;
        }
    }
    return true;
}

int main() {
    int n;
    std::cin >> n;
    int total = 0;
    int bad = 0;
    for (int i = 0; i < n; i++) {
        std::string text;
        std::cin >> text;
        if (isInt(text) && std::stoi(text) >= 0) {
            total += std::stoi(text);
        } else {
            bad++;
        }
    }
    std::cout << "sum: " << total << "\n";
    std::cout << "bad: " << bad << "\n";
    std::cout << "ok: " << (n - bad) * 100 / n << "%\n";
    return 0;
}`,
          } },
      ] },
    ] },

    { id: 'shop', day: 30, projects: [
      { id: 'product', steps: [
        { tests: [{ in: 'seeds 3 10\n', out: 'seeds: 30' }, { in: 'corn 2 0\n', out: 'corn: 0' }],
          sol: {
            python: R`class Product:
    def __init__(self, name, price, stock):
        self.name = name
        self.price = price
        self.stock = stock

    def total(self):
        return self.price * self.stock

name, price, stock = input().split()
p = Product(name, int(price), int(stock))
print(p.name + ":", p.total())`,
            javascript: R`class Product {
  constructor(name, price, stock) {
    this.name = name;
    this.price = price;
    this.stock = stock;
  }

  total() {
    return this.price * this.stock;
  }
}

const [name, price, stock] = prompt().split(" ");
const p = new Product(name, Number(price), Number(stock));
console.log(p.name + ":", p.total());`,
            java: R`import java.util.Scanner;

public class Main {
    static class Product {
        String name;
        int price;
        int stock;

        Product(String name, int price, int stock) {
            this.name = name;
            this.price = price;
            this.stock = stock;
        }

        int total() {
            return price * stock;
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        Product p = new Product(sc.next(), sc.nextInt(), sc.nextInt());
        System.out.println(p.name + ": " + p.total());
    }
}`,
            cpp: R`#include <iostream>
#include <string>

class Product {
public:
    std::string name;
    int price;
    int stock;

    Product(std::string n, int p, int s) : name(n), price(p), stock(s) {}

    int total() {
        return price * stock;
    }
};

int main() {
    std::string name;
    int price, stock;
    std::cin >> name >> price >> stock;
    Product p(name, price, stock);
    std::cout << p.name << ": " << p.total() << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: 'seeds 3 10\n4\n', out: 'seeds: 30\nsold\nstock: 6' }, { in: 'corn 2 0\n1\n', out: 'corn: 0\nnot enough\nstock: 0' }],
          sol: {
            python: R`class Product:
    def __init__(self, name, price, stock):
        self.name = name
        self.price = price
        self.stock = stock

    def total(self):
        return self.price * self.stock

    def sell(self, q):
        if q <= self.stock:
            self.stock -= q
            return True
        return False

name, price, stock = input().split()
p = Product(name, int(price), int(stock))
print(p.name + ":", p.total())
q = int(input())
if p.sell(q):
    print("sold")
else:
    print("not enough")
print("stock:", p.stock)`,
            javascript: R`class Product {
  constructor(name, price, stock) {
    this.name = name;
    this.price = price;
    this.stock = stock;
  }

  total() {
    return this.price * this.stock;
  }

  sell(q) {
    if (q <= this.stock) {
      this.stock -= q;
      return true;
    }
    return false;
  }
}

const [name, price, stock] = prompt().split(" ");
const p = new Product(name, Number(price), Number(stock));
console.log(p.name + ":", p.total());
const q = Number(prompt());
if (p.sell(q)) {
  console.log("sold");
} else {
  console.log("not enough");
}
console.log("stock:", p.stock);`,
            java: R`import java.util.Scanner;

public class Main {
    static class Product {
        String name;
        int price;
        int stock;

        Product(String name, int price, int stock) {
            this.name = name;
            this.price = price;
            this.stock = stock;
        }

        int total() {
            return price * stock;
        }

        boolean sell(int q) {
            if (q <= stock) {
                stock -= q;
                return true;
            }
            return false;
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        Product p = new Product(sc.next(), sc.nextInt(), sc.nextInt());
        System.out.println(p.name + ": " + p.total());
        int q = sc.nextInt();
        if (p.sell(q)) {
            System.out.println("sold");
        } else {
            System.out.println("not enough");
        }
        System.out.println("stock: " + p.stock);
    }
}`,
            cpp: R`#include <iostream>
#include <string>

class Product {
public:
    std::string name;
    int price;
    int stock;

    Product(std::string n, int p, int s) : name(n), price(p), stock(s) {}

    int total() {
        return price * stock;
    }

    bool sell(int q) {
        if (q <= stock) {
            stock -= q;
            return true;
        }
        return false;
    }
};

int main() {
    std::string name;
    int price, stock;
    std::cin >> name >> price >> stock;
    Product p(name, price, stock);
    std::cout << p.name << ": " << p.total() << "\n";
    int q;
    std::cin >> q;
    if (p.sell(q)) {
        std::cout << "sold\n";
    } else {
        std::cout << "not enough\n";
    }
    std::cout << "stock: " << p.stock << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: 'seeds 3 10\n3\nsell 4\nadd 5\nsell 20\n', out: 'seeds: 30\nsold\nnot enough\nstock: 11' }, { in: 'corn 2 0\n2\nadd 3\nsell 3\n', out: 'corn: 0\nsold\nstock: 0' }],
          sol: {
            python: R`class Product:
    def __init__(self, name, price, stock):
        self.name = name
        self.price = price
        self.stock = stock

    def total(self):
        return self.price * self.stock

    def sell(self, q):
        if q <= self.stock:
            self.stock -= q
            return True
        return False

    def restock(self, q):
        self.stock += q

name, price, stock = input().split()
p = Product(name, int(price), int(stock))
print(p.name + ":", p.total())
n = int(input())
for i in range(n):
    op, q = input().split()
    if op == "sell":
        if p.sell(int(q)):
            print("sold")
        else:
            print("not enough")
    else:
        p.restock(int(q))
print("stock:", p.stock)`,
            javascript: R`class Product {
  constructor(name, price, stock) {
    this.name = name;
    this.price = price;
    this.stock = stock;
  }

  total() {
    return this.price * this.stock;
  }

  sell(q) {
    if (q <= this.stock) {
      this.stock -= q;
      return true;
    }
    return false;
  }

  restock(q) {
    this.stock += q;
  }
}

const [name, price, stock] = prompt().split(" ");
const p = new Product(name, Number(price), Number(stock));
console.log(p.name + ":", p.total());
const n = Number(prompt());
for (let i = 0; i < n; i++) {
  const [op, q] = prompt().split(" ");
  if (op === "sell") {
    if (p.sell(Number(q))) {
      console.log("sold");
    } else {
      console.log("not enough");
    }
  } else {
    p.restock(Number(q));
  }
}
console.log("stock:", p.stock);`,
            java: R`import java.util.Scanner;

public class Main {
    static class Product {
        String name;
        int price;
        int stock;

        Product(String name, int price, int stock) {
            this.name = name;
            this.price = price;
            this.stock = stock;
        }

        int total() {
            return price * stock;
        }

        boolean sell(int q) {
            if (q <= stock) {
                stock -= q;
                return true;
            }
            return false;
        }

        void restock(int q) {
            stock += q;
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        Product p = new Product(sc.next(), sc.nextInt(), sc.nextInt());
        System.out.println(p.name + ": " + p.total());
        int n = sc.nextInt();
        for (int i = 0; i < n; i++) {
            String op = sc.next();
            int q = sc.nextInt();
            if (op.equals("sell")) {
                if (p.sell(q)) {
                    System.out.println("sold");
                } else {
                    System.out.println("not enough");
                }
            } else {
                p.restock(q);
            }
        }
        System.out.println("stock: " + p.stock);
    }
}`,
            cpp: R`#include <iostream>
#include <string>

class Product {
public:
    std::string name;
    int price;
    int stock;

    Product(std::string n, int p, int s) : name(n), price(p), stock(s) {}

    int total() {
        return price * stock;
    }

    bool sell(int q) {
        if (q <= stock) {
            stock -= q;
            return true;
        }
        return false;
    }

    void restock(int q) {
        stock += q;
    }
};

int main() {
    std::string name;
    int price, stock;
    std::cin >> name >> price >> stock;
    Product p(name, price, stock);
    std::cout << p.name << ": " << p.total() << "\n";
    int n;
    std::cin >> n;
    for (int i = 0; i < n; i++) {
        std::string op;
        int q;
        std::cin >> op >> q;
        if (op == "sell") {
            if (p.sell(q)) {
                std::cout << "sold\n";
            } else {
                std::cout << "not enough\n";
            }
        } else {
            p.restock(q);
        }
    }
    std::cout << "stock: " << p.stock << "\n";
    return 0;
}`,
          } },
      ] },
      { id: 'inventory', steps: [
        { tests: [{ in: '2\nseeds 3 10\ncorn 2 5\n', out: 'products: 2' }, { in: '0\n', out: 'products: 0' }],
          sol: {
            python: R`class Product:
    def __init__(self, name, price, stock):
        self.name = name
        self.price = price
        self.stock = stock

    def total(self):
        return self.price * self.stock

class Shop:
    def __init__(self):
        self.products = []

    def add(self, product):
        self.products.append(product)

shop = Shop()
n = int(input())
for i in range(n):
    name, price, stock = input().split()
    shop.add(Product(name, int(price), int(stock)))
print("products:", len(shop.products))`,
            javascript: R`class Product {
  constructor(name, price, stock) {
    this.name = name;
    this.price = price;
    this.stock = stock;
  }

  total() {
    return this.price * this.stock;
  }
}

class Shop {
  constructor() {
    this.products = [];
  }

  add(product) {
    this.products.push(product);
  }
}

const shop = new Shop();
const n = Number(prompt());
for (let i = 0; i < n; i++) {
  const [name, price, stock] = prompt().split(" ");
  shop.add(new Product(name, Number(price), Number(stock)));
}
console.log("products:", shop.products.length);`,
            java: R`import java.util.*;

public class Main {
    static class Product {
        String name;
        int price;
        int stock;

        Product(String name, int price, int stock) {
            this.name = name;
            this.price = price;
            this.stock = stock;
        }

        int total() {
            return price * stock;
        }
    }

    static class Shop {
        List<Product> products = new ArrayList<>();

        void add(Product product) {
            products.add(product);
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        Shop shop = new Shop();
        int n = sc.nextInt();
        for (int i = 0; i < n; i++) {
            shop.add(new Product(sc.next(), sc.nextInt(), sc.nextInt()));
        }
        System.out.println("products: " + shop.products.size());
    }
}`,
            cpp: R`#include <iostream>
#include <string>
#include <vector>

class Product {
public:
    std::string name;
    int price;
    int stock;

    Product(std::string n, int p, int s) : name(n), price(p), stock(s) {}

    int total() {
        return price * stock;
    }
};

class Shop {
public:
    std::vector<Product> products;

    void add(const Product& product) {
        products.push_back(product);
    }
};

int main() {
    Shop shop;
    int n;
    std::cin >> n;
    for (int i = 0; i < n; i++) {
        std::string name;
        int price, stock;
        std::cin >> name >> price >> stock;
        shop.add(Product(name, price, stock));
    }
    std::cout << "products: " << shop.products.size() << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '2\nseeds 3 10\ncorn 2 5\n', out: 'products: 2\nvalue: 40' }, { in: '0\n', out: 'products: 0\nvalue: 0' }],
          sol: {
            python: R`class Product:
    def __init__(self, name, price, stock):
        self.name = name
        self.price = price
        self.stock = stock

    def total(self):
        return self.price * self.stock

class Shop:
    def __init__(self):
        self.products = []

    def add(self, product):
        self.products.append(product)

    def value(self):
        total = 0
        for product in self.products:
            total += product.total()
        return total

shop = Shop()
n = int(input())
for i in range(n):
    name, price, stock = input().split()
    shop.add(Product(name, int(price), int(stock)))
print("products:", len(shop.products))
print("value:", shop.value())`,
            javascript: R`class Product {
  constructor(name, price, stock) {
    this.name = name;
    this.price = price;
    this.stock = stock;
  }

  total() {
    return this.price * this.stock;
  }
}

class Shop {
  constructor() {
    this.products = [];
  }

  add(product) {
    this.products.push(product);
  }

  value() {
    let total = 0;
    for (const product of this.products) {
      total += product.total();
    }
    return total;
  }
}

const shop = new Shop();
const n = Number(prompt());
for (let i = 0; i < n; i++) {
  const [name, price, stock] = prompt().split(" ");
  shop.add(new Product(name, Number(price), Number(stock)));
}
console.log("products:", shop.products.length);
console.log("value:", shop.value());`,
            java: R`import java.util.*;

public class Main {
    static class Product {
        String name;
        int price;
        int stock;

        Product(String name, int price, int stock) {
            this.name = name;
            this.price = price;
            this.stock = stock;
        }

        int total() {
            return price * stock;
        }
    }

    static class Shop {
        List<Product> products = new ArrayList<>();

        void add(Product product) {
            products.add(product);
        }

        int value() {
            int total = 0;
            for (Product product : products) {
                total += product.total();
            }
            return total;
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        Shop shop = new Shop();
        int n = sc.nextInt();
        for (int i = 0; i < n; i++) {
            shop.add(new Product(sc.next(), sc.nextInt(), sc.nextInt()));
        }
        System.out.println("products: " + shop.products.size());
        System.out.println("value: " + shop.value());
    }
}`,
            cpp: R`#include <iostream>
#include <string>
#include <vector>

class Product {
public:
    std::string name;
    int price;
    int stock;

    Product(std::string n, int p, int s) : name(n), price(p), stock(s) {}

    int total() {
        return price * stock;
    }
};

class Shop {
public:
    std::vector<Product> products;

    void add(const Product& product) {
        products.push_back(product);
    }

    int value() {
        int total = 0;
        for (Product& product : products) {
            total += product.total();
        }
        return total;
    }
};

int main() {
    Shop shop;
    int n;
    std::cin >> n;
    for (int i = 0; i < n; i++) {
        std::string name;
        int price, stock;
        std::cin >> name >> price >> stock;
        shop.add(Product(name, price, stock));
    }
    std::cout << "products: " << shop.products.size() << "\n";
    std::cout << "value: " << shop.value() << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '2\nseeds 3 10\ncorn 2 5\ncorn\n', out: 'products: 2\nvalue: 40\nprice: 2' }, { in: '1\nseeds 3 10\nnuts\n', out: 'products: 1\nvalue: 30\nunknown' }],
          sol: {
            python: R`class Product:
    def __init__(self, name, price, stock):
        self.name = name
        self.price = price
        self.stock = stock

    def total(self):
        return self.price * self.stock

class Shop:
    def __init__(self):
        self.products = []

    def add(self, product):
        self.products.append(product)

    def value(self):
        total = 0
        for product in self.products:
            total += product.total()
        return total

    def find(self, name):
        for product in self.products:
            if product.name == name:
                return product
        return None

shop = Shop()
n = int(input())
for i in range(n):
    name, price, stock = input().split()
    shop.add(Product(name, int(price), int(stock)))
print("products:", len(shop.products))
print("value:", shop.value())
found = shop.find(input())
if found is None:
    print("unknown")
else:
    print("price:", found.price)`,
            javascript: R`class Product {
  constructor(name, price, stock) {
    this.name = name;
    this.price = price;
    this.stock = stock;
  }

  total() {
    return this.price * this.stock;
  }
}

class Shop {
  constructor() {
    this.products = [];
  }

  add(product) {
    this.products.push(product);
  }

  value() {
    let total = 0;
    for (const product of this.products) {
      total += product.total();
    }
    return total;
  }

  find(name) {
    for (const product of this.products) {
      if (product.name === name) {
        return product;
      }
    }
    return null;
  }
}

const shop = new Shop();
const n = Number(prompt());
for (let i = 0; i < n; i++) {
  const [name, price, stock] = prompt().split(" ");
  shop.add(new Product(name, Number(price), Number(stock)));
}
console.log("products:", shop.products.length);
console.log("value:", shop.value());
const found = shop.find(prompt());
if (found === null) {
  console.log("unknown");
} else {
  console.log("price:", found.price);
}`,
            java: R`import java.util.*;

public class Main {
    static class Product {
        String name;
        int price;
        int stock;

        Product(String name, int price, int stock) {
            this.name = name;
            this.price = price;
            this.stock = stock;
        }

        int total() {
            return price * stock;
        }
    }

    static class Shop {
        List<Product> products = new ArrayList<>();

        void add(Product product) {
            products.add(product);
        }

        int value() {
            int total = 0;
            for (Product product : products) {
                total += product.total();
            }
            return total;
        }

        Product find(String name) {
            for (Product product : products) {
                if (product.name.equals(name)) {
                    return product;
                }
            }
            return null;
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        Shop shop = new Shop();
        int n = sc.nextInt();
        for (int i = 0; i < n; i++) {
            shop.add(new Product(sc.next(), sc.nextInt(), sc.nextInt()));
        }
        System.out.println("products: " + shop.products.size());
        System.out.println("value: " + shop.value());
        Product found = shop.find(sc.next());
        if (found == null) {
            System.out.println("unknown");
        } else {
            System.out.println("price: " + found.price);
        }
    }
}`,
            cpp: R`#include <iostream>
#include <string>
#include <vector>

class Product {
public:
    std::string name;
    int price;
    int stock;

    Product(std::string n, int p, int s) : name(n), price(p), stock(s) {}

    int total() {
        return price * stock;
    }
};

class Shop {
public:
    std::vector<Product> products;

    void add(const Product& product) {
        products.push_back(product);
    }

    int value() {
        int total = 0;
        for (Product& product : products) {
            total += product.total();
        }
        return total;
    }

    Product* find(const std::string& name) {
        for (Product& product : products) {
            if (product.name == name) {
                return &product;
            }
        }
        return nullptr;
    }
};

int main() {
    Shop shop;
    int n;
    std::cin >> n;
    for (int i = 0; i < n; i++) {
        std::string name;
        int price, stock;
        std::cin >> name >> price >> stock;
        shop.add(Product(name, price, stock));
    }
    std::cout << "products: " << shop.products.size() << "\n";
    std::cout << "value: " << shop.value() << "\n";
    std::string wanted;
    std::cin >> wanted;
    Product* found = shop.find(wanted);
    if (found == nullptr) {
        std::cout << "unknown\n";
    } else {
        std::cout << "price: " << found->price << "\n";
    }
    return 0;
}`,
          } },
      ] },
      { id: 'orders', steps: [
        { tests: [{ in: '2\nseeds 3\ncorn 2\n2\nseeds 4\nnuts 9\n', out: 'order: 12' }, { in: '1\ncorn 2\n1\ncorn 5\n', out: 'order: 10' }],
          sol: {
            python: R`n = int(input())
prices = {}
for i in range(n):
    name, price = input().split()
    prices[name] = int(price)
m = int(input())
order = 0
for i in range(m):
    name, qty = input().split()
    if name in prices:
        order += prices[name] * int(qty)
print("order:", order)`,
            javascript: R`const n = Number(prompt());
const prices = {};
for (let i = 0; i < n; i++) {
  const [name, price] = prompt().split(" ");
  prices[name] = Number(price);
}
const m = Number(prompt());
let order = 0;
for (let i = 0; i < m; i++) {
  const [name, qty] = prompt().split(" ");
  if (name in prices) {
    order += prices[name] * Number(qty);
  }
}
console.log("order:", order);`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> prices = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            prices.put(name, sc.nextInt());
        }
        int m = sc.nextInt();
        int order = 0;
        for (int i = 0; i < m; i++) {
            String name = sc.next();
            int qty = sc.nextInt();
            if (prices.containsKey(name)) {
                order += prices.get(name) * qty;
            }
        }
        System.out.println("order: " + order);
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> prices;
    for (int i = 0; i < n; i++) {
        std::string name;
        int price;
        std::cin >> name >> price;
        prices[name] = price;
    }
    int m;
    std::cin >> m;
    int order = 0;
    for (int i = 0; i < m; i++) {
        std::string name;
        int qty;
        std::cin >> name >> qty;
        if (prices.count(name) > 0) {
            order += prices[name] * qty;
        }
    }
    std::cout << "order: " << order << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '2\nseeds 3\ncorn 2\n2\nseeds 4\nnuts 9\n', out: 'order: 12\ndiscount: 0\npay: 12' }, { in: '1\nseeds 6\n1\nseeds 10\n', out: 'order: 60\ndiscount: 6\npay: 54' }],
          sol: {
            python: R`n = int(input())
prices = {}
for i in range(n):
    name, price = input().split()
    prices[name] = int(price)
m = int(input())
order = 0
for i in range(m):
    name, qty = input().split()
    if name in prices:
        order += prices[name] * int(qty)
if order > 50:
    discount = order // 10
else:
    discount = 0
print("order:", order)
print("discount:", discount)
print("pay:", order - discount)`,
            javascript: R`const n = Number(prompt());
const prices = {};
for (let i = 0; i < n; i++) {
  const [name, price] = prompt().split(" ");
  prices[name] = Number(price);
}
const m = Number(prompt());
let order = 0;
for (let i = 0; i < m; i++) {
  const [name, qty] = prompt().split(" ");
  if (name in prices) {
    order += prices[name] * Number(qty);
  }
}
let discount = 0;
if (order > 50) {
  discount = Math.floor(order / 10);
}
console.log("order:", order);
console.log("discount:", discount);
console.log("pay:", order - discount);`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> prices = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            prices.put(name, sc.nextInt());
        }
        int m = sc.nextInt();
        int order = 0;
        for (int i = 0; i < m; i++) {
            String name = sc.next();
            int qty = sc.nextInt();
            if (prices.containsKey(name)) {
                order += prices.get(name) * qty;
            }
        }
        int discount = 0;
        if (order > 50) {
            discount = order / 10;
        }
        System.out.println("order: " + order);
        System.out.println("discount: " + discount);
        System.out.println("pay: " + (order - discount));
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> prices;
    for (int i = 0; i < n; i++) {
        std::string name;
        int price;
        std::cin >> name >> price;
        prices[name] = price;
    }
    int m;
    std::cin >> m;
    int order = 0;
    for (int i = 0; i < m; i++) {
        std::string name;
        int qty;
        std::cin >> name >> qty;
        if (prices.count(name) > 0) {
            order += prices[name] * qty;
        }
    }
    int discount = 0;
    if (order > 50) {
        discount = order / 10;
    }
    std::cout << "order: " << order << "\n";
    std::cout << "discount: " << discount << "\n";
    std::cout << "pay: " << order - discount << "\n";
    return 0;
}`,
          } },
        { tests: [{ in: '2\nseeds 3\ncorn 2\n2\ncorn 5\nseeds 2\n', out: 'order: 16\ndiscount: 0\npay: 16\ntop: corn' }, { in: '1\nseeds 6\n1\nnuts 2\n', out: 'order: 0\ndiscount: 0\npay: 0\ntop: none' }],
          sol: {
            python: R`n = int(input())
prices = {}
for i in range(n):
    name, price = input().split()
    prices[name] = int(price)
m = int(input())
order = 0
top = "none"
top_amount = -1
for i in range(m):
    name, qty = input().split()
    if name in prices:
        amount = prices[name] * int(qty)
        order += amount
        if amount > top_amount:
            top = name
            top_amount = amount
if order > 50:
    discount = order // 10
else:
    discount = 0
print("order:", order)
print("discount:", discount)
print("pay:", order - discount)
print("top:", top)`,
            javascript: R`const n = Number(prompt());
const prices = {};
for (let i = 0; i < n; i++) {
  const [name, price] = prompt().split(" ");
  prices[name] = Number(price);
}
const m = Number(prompt());
let order = 0;
let top = "none";
let topAmount = -1;
for (let i = 0; i < m; i++) {
  const [name, qty] = prompt().split(" ");
  if (name in prices) {
    const amount = prices[name] * Number(qty);
    order += amount;
    if (amount > topAmount) {
      top = name;
      topAmount = amount;
    }
  }
}
let discount = 0;
if (order > 50) {
  discount = Math.floor(order / 10);
}
console.log("order:", order);
console.log("discount:", discount);
console.log("pay:", order - discount);
console.log("top:", top);`,
            java: R`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        Map<String, Integer> prices = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String name = sc.next();
            prices.put(name, sc.nextInt());
        }
        int m = sc.nextInt();
        int order = 0;
        String top = "none";
        int topAmount = -1;
        for (int i = 0; i < m; i++) {
            String name = sc.next();
            int qty = sc.nextInt();
            if (prices.containsKey(name)) {
                int amount = prices.get(name) * qty;
                order += amount;
                if (amount > topAmount) {
                    top = name;
                    topAmount = amount;
                }
            }
        }
        int discount = 0;
        if (order > 50) {
            discount = order / 10;
        }
        System.out.println("order: " + order);
        System.out.println("discount: " + discount);
        System.out.println("pay: " + (order - discount));
        System.out.println("top: " + top);
    }
}`,
            cpp: R`#include <iostream>
#include <map>
#include <string>

int main() {
    int n;
    std::cin >> n;
    std::map<std::string, int> prices;
    for (int i = 0; i < n; i++) {
        std::string name;
        int price;
        std::cin >> name >> price;
        prices[name] = price;
    }
    int m;
    std::cin >> m;
    int order = 0;
    std::string top = "none";
    int topAmount = -1;
    for (int i = 0; i < m; i++) {
        std::string name;
        int qty;
        std::cin >> name >> qty;
        if (prices.count(name) > 0) {
            int amount = prices[name] * qty;
            order += amount;
            if (amount > topAmount) {
                top = name;
                topAmount = amount;
            }
        }
    }
    int discount = 0;
    if (order > 50) {
        discount = order / 10;
    }
    std::cout << "order: " << order << "\n";
    std::cout << "discount: " << discount << "\n";
    std::cout << "pay: " << order - discount << "\n";
    std::cout << "top: " << top << "\n";
    return 0;
}`,
          } },
      ] },
    ] },
  );
})(typeof window !== 'undefined' ? window : globalThis);
