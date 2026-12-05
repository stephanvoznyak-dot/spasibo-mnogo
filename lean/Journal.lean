/-
  Спасибо много — машинная проверка сальдо.

  Это не доказательство Ed25519 и QR и не построчная сверка с TypeScript.
  Соответствие коду: `src/protocol/derive.ts`.
  Финальный акт: должник `from` получает −amount, кредитор `to` получает +amount.
  Списание ребра: `from` получает +r, `to` получает −r.
  На треугольнике A→B→C→A сальдо каждого из трёх возвращается к нулю:
  каждый ровно один раз должник и один раз кредитор.
  Остаток акта режется через `min`, поэтому списание не уходит ниже нуля и не теряет сумму.
-/

namespace Journal

abbrev Party := Nat

/-- Сальдо: список пар «участник, позиция». -/
def total : List (Party × Int) → Int
  | [] => 0
  | (_, v) :: rest => v + total rest

/-- Позиция участника. Если его нет в списке, позиция нулевая. -/
def lookup : List (Party × Int) → Party → Int
  | [], _ => 0
  | (q, v) :: rest, p => if q = p then v else lookup rest p

/-- Прибавить `d` к позиции участника. Новый участник добавляется в конец. -/
def add : List (Party × Int) → Party → Int → List (Party × Int)
  | [], p, d => [(p, d)]
  | (q, v) :: rest, p, d =>
      if q = p then (q, v + d) :: rest else (q, v) :: add rest p d

theorem total_add (net : List (Party × Int)) (p : Party) (d : Int) :
    total (add net p d) = total net + d := by
  induction net with
  | nil => simp [add, total]
  | cons head rest ih =>
    cases head with
    | mk q v =>
      by_cases h : q = p
      · simp [add, total, h]
        omega
      · simp [add, total, h, ih]
        omega

/-- Финальный акт: должник минус сумма, кредитор плюс сумма. -/
def postAct (net : List (Party × Int)) (from_ to : Party) (amount : Nat) : List (Party × Int) :=
  add (add net from_ (-(amount : Int))) to (amount : Int)

theorem postAct_preserves (net : List (Party × Int)) (from_ to : Party) (amount : Nat) :
    total (postAct net from_ to amount) = total net := by
  unfold postAct
  rw [total_add, total_add]
  omega

/-- Списание одного ребра на `r`. -/
def reduceEdge (net : List (Party × Int)) (from_ to : Party) (r : Nat) : List (Party × Int) :=
  add (add net from_ (r : Int)) to (-(r : Int))

theorem reduceEdge_preserves (net : List (Party × Int)) (from_ to : Party) (r : Nat) :
    total (reduceEdge net from_ to r) = total net := by
  unfold reduceEdge
  rw [total_add, total_add]
  omega

/-- Любой список списаний сохраняет сумму сальдо. -/
def reduceEdges (net : List (Party × Int)) (edges : List (Party × Party)) (r : Nat) :
    List (Party × Int) :=
  match edges with
  | [] => net
  | e :: rest => reduceEdges (reduceEdge net e.1 e.2 r) rest r

theorem reduceEdges_preserves (net : List (Party × Int)) (edges : List (Party × Party)) (r : Nat) :
    total (reduceEdges net edges r) = total net := by
  induction edges generalizing net with
  | nil => rfl
  | cons e rest ih =>
    simp only [reduceEdges]
    rw [ih, reduceEdge_preserves]

/-- Вклад участника: +1 за каждое ребро, где он должник, −1 где он кредитор. -/
def contrib : List (Party × Party) → Party → Int
  | [], _ => 0
  | (fr, to) :: rest, p =>
      (if fr = p then (1 : Int) else 0) + (if to = p then -1 else 0) + contrib rest p

/-- Треугольник A→B→C→A не двигает вклад ни одного из трёх. -/
theorem triangle_contrib (a b c : Party) (hab : a ≠ b) (hbc : b ≠ c) (hca : c ≠ a) :
    contrib [(a, b), (b, c), (c, a)] a = 0 ∧
    contrib [(a, b), (b, c), (c, a)] b = 0 ∧
    contrib [(a, b), (b, c), (c, a)] c = 0 := by
  simp [contrib, if_neg hab, if_neg hbc, if_neg hca,
    if_neg (Ne.symm hab), if_neg (Ne.symm hbc), if_neg (Ne.symm hca)]

/-- После треугольника позиция каждого из трёх — ноль, если начинали с пустого сальдо. -/
theorem triangle_flat (a b c : Party) (r : Nat) (hab : a ≠ b) (hbc : b ≠ c) (hca : c ≠ a) :
    let net := reduceEdges [] [(a, b), (b, c), (c, a)] r
    lookup net a = 0 ∧ lookup net b = 0 ∧ lookup net c = 0 := by
  simp [reduceEdges, reduceEdge, add, lookup, hab, hbc, hca,
    Ne.symm hab, Ne.symm hbc, Ne.symm hca]
  omega

/-- Кусок остатка. Берётся не больше, чем лежит на акте. -/
def take (rem need : Nat) : Nat := min rem need

theorem take_le_remaining (rem need : Nat) : take rem need ≤ rem := by
  unfold take
  exact Nat.min_le_left rem need

/-- Списание и остаток складываются обратно в исходный остаток. Сумма не теряется. -/
theorem remaining_splits (rem need : Nat) :
    rem - take rem need + take rem need = rem := by
  unfold take
  exact Nat.sub_add_cancel (Nat.min_le_left rem need)

end Journal
