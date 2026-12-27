const people = document.querySelectorAll(".person");
const form = document.getElementById("message-form");
const message = document.getElementById("message");
const count = document.getElementById("count");
const statusBox = document.getElementById("status");
const send = document.getElementById("send");
let selectedPerson = "";

const digits = value => String(value).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
message.addEventListener("input", () => {
  count.textContent = `${digits(message.value.length)} / ۱۵۰۰`;
});
people.forEach(button => button.addEventListener("click", () => {
  people.forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  selectedPerson = button.dataset.person;
  statusBox.textContent = "";
  statusBox.className = "status";
}));
form.addEventListener("submit", async event => {
  event.preventDefault();
  statusBox.className = "status";
  if (!selectedPerson) {
    statusBox.textContent = "اول یکی از اعضا را انتخاب کن.";
    return;
  }
  const text = message.value.trim();
  if (text.length < 2) {
    statusBox.textContent = "پیامت خیلی کوتاهه؛ کمی بیشتر بنویس.";
    return;
  }
  send.disabled = true;
  send.textContent = "در حال ارسال...";
  try {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({recipient:selectedPerson, message:text})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "ارسال پیام انجام نشد.");
    statusBox.textContent = "پیامت با موفقیت ارسال شد. ممنون ازت ❤️";
    statusBox.className = "status success";
    message.value = "";
    count.textContent = "۰ / ۱۵۰۰";
    people.forEach(item => item.classList.remove("active"));
    selectedPerson = "";
  } catch (error) {
    statusBox.textContent = error.message || "ارتباط با سرور برقرار نشد.";
  } finally {
    send.disabled = false;
    send.textContent = "ارسال پیام";
  }
});
