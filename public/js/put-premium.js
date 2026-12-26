const STORIES = {
  win: {
    title: "TATASTEEL 150 PE",
    steps: [
      { label: "Scan", value: "73 names scanned", text: "TATASTEEL cleared the F&O universe, still passed the business audit, sat below its 200-EMA and closed lower on the entry day. Entry rules R1, R3 and R5 all green." },
      { label: "Sell", value: "₹2.72 per share", text: "Sold the 150 PE for one lot of 2,750 shares on 25 Nov 2026. Limit order only — market orders are blocked in stock options." },
      { label: "Decay", value: "−34%", text: "The stock held above the strike and the premium bled through the first rung. Rule R9 says take 30% and move on instead of holding to expiry." },
      { label: "Exit", value: "₹1.79", text: "Bought the leg back at ₹1.79 on 26 Nov 2026 after holding 1 day." },
      { label: "Result", value: "+2,558", text: "Booked +2,558 on a premium of ₹2.72 per share. Small, fast, and repeatable — that is the business." }
    ]
  },
  roll: {
    title: "ONGC 250 PE",
    steps: [
      { label: "Sell", value: "₹18.01 per share", text: "Sold the 250 PE at ₹18.01 on 3 Nov 2026 for the 23 Nov 2026 expiry. Premium collected, margin blocked, nothing else to do." },
      { label: "Pressure", value: "₹26.41 mark", text: "The stock kept sliding and the premium rose instead of decaying. The loss on the leg is now larger than the premium collected — the exact risk this business carries." },
      { label: "Roll (R10)", value: "−18,900 booked", text: "Closed the leg at ₹26.41 and rolled to the next expiry on the SAME 250 strike. The strike is never lowered and the loss is never averaged away." },
      { label: "Recovery target", value: "₹16.93", text: "The new leg was sold at ₹25.85 with a recovery target set from the recovery rule (R10 with R13), not from hope." },
      { label: "Status", value: "+₹1,823 open", text: "The rolled leg is open today with the strike still withheld from this page until it exits. Loss shown, recovery in progress — both visible." }
    ]
  }
};

let cur = "win";
let step = 0;

function paint() {
  const st = STORIES[cur];
  const btns = document.querySelectorAll(".seg button");
  btns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.story === cur)));
  const wrap = document.getElementById("steps");
  if (!wrap) return;
  wrap.innerHTML = "";
  st.steps.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.textContent = s.label;
    b.setAttribute("aria-selected", String(i === step));
    b.addEventListener("click", () => {
      step = i;
      paint();
    });
    wrap.appendChild(b);
  });
  const s = st.steps[step];
  const labelEl = document.getElementById("sLabel");
  const valueEl = document.getElementById("sValue");
  const textEl = document.getElementById("sText");
  if (labelEl) labelEl.textContent = st.title + " · " + s.label;
  if (valueEl) valueEl.textContent = s.value || "";
  if (textEl) textEl.textContent = s.text;
}

document.querySelectorAll(".seg button").forEach((b) =>
  b.addEventListener("click", () => {
    cur = b.dataset.story || "win";
    step = 0;
    paint();
  })
);

paint();
