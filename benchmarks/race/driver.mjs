// Each actor's first step observes the book and its second step attempts the write.
export const schedules = ['AABB', 'ABAB', 'ABBA', 'BAAB', 'BABA', 'BBAA'];
export const modes = ['naive', 'atomic', 'checked'];
export const trials = 100_000;

function steps(schedule) {
  const seen = new Set();
  return [...schedule]
    .map((actor) => {
      const name = actor.toLowerCase();
      if (seen.has(actor)) return `attempt(&mut book, mode, ${name}, amount);`;
      seen.add(actor);
      return `let ${name} = book.held;`;
    })
    .join('\n');
}

export function driver() {
  const branches = schedules.map((s, i) => `if order == ${i} { ${steps(s)} }`).join('\n');
  const calls = [];
  for (const price of [8, 5]) {
    for (const [i] of modes.entries()) {
      calls.push(`simulate(${i},${price});`);
    }
    // Enumerate the fresh snapshots reachable before either SQLite writer commits.
    for (const held of [0, price]) {
      calls.push(`{ let mut book = Account { limit:10, spent:0, held:${held} };
      let ok = commit(&mut book,${held},${price});
      println!("row {} {} {} {}",${price}u64,${held}u64,ok,book.held); }`);
    }
  }
  return `
fn attempt(book: &mut Account, mode: u64, observed: u64, amount: u64) {
    if mode == 0 {
        if can_reserve(book.limit, book.spent, observed, amount) { book.held += amount; }
    } else if mode == 1 {
        if can_reserve(book.limit, book.spent, book.held, amount) { book.held += amount; }
    } else {
        let stale = observed != book.held;
        let ok = commit(book, observed, amount);
        if !ok && stale {
            let fresh = book.held;
            let _retry = commit(book, fresh, amount);
        }
    }
}

fn simulate(mode: u64, amount: u64) {
    let mut i = 0u64;
    let mut excess = 0u64;
    let mut total = 0u64;
    while i < ${trials} {
        let order = i % 6;
        let mut book = Account { limit:10, spent:0, held:0 };
        ${branches}
        if i < 6 { println!("case {} {} {} {}",mode,amount,order,book.held); }
        if book.held > book.limit { excess += 1; }
        total += book.held;
        i += 1;
    }
    println!("sum {} {} {} {}",mode,amount,excess,total);
}
fn main() { ${calls.join('\n')} }
`;
}
