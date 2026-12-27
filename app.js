const memberButtons = [...document.querySelectorAll(".member")];
const messageInput = document.getElementById("message");
const charCount = document.getElementById("charCount");
const form = document.getElementById("messageForm");
const sendButton = document.getElementById("sendButton");
const notice = document.getElementById("notice");
let selectedMember = "";

const persianDigits = value => String(value).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

memberButtons.forEach(button => {
  button.addEventListener("click", () => {
    selectedMember = button.dataset.member;
    memberButtons.forEach(item => item.classList.toggle("selected", item === button));
    notice.textContent = "";
    notice.className = "notice";
  });
});

messageInput.addEventListener("input", () => {
  charCount.textContent = `${persianDigits(messageInput.value.length)} / ۱۰۰۰`;
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  notice.className = "notice";
  if (!selectedMember) {
    notice.textContent = "اول یکی از اعضا رو انتخاب کن.";
    notice.classList.add("error");
    return;
  }
  const message = messageInput.value.trim();
  if (message.length < 2) {
    notice.textContent = "لطفاً پیام کامل‌تری بنویس.";
    notice.classList.add("error");
    return;
  }

  sendButton.disabled = true;
  sendButton.querySelector("span").textContent = "در حال ارسال...";
  try {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        member: selectedMember,
        message,
        website: document.getElementById("website").value
      })
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "ارسال انجام نشد.");
    notice.textContent = data.message;
    notice.classList.add("success");
    messageInput.value = "";
    charCount.textContent = "۰ / ۱۰۰۰";
    selectedMember = "";
    memberButtons.forEach(item => item.classList.remove("selected"));
  } catch (error) {
    notice.textContent = error.message || "خطا در ارتباط با سرور.";
    notice.classList.add("error");
  } finally {
    sendButton.disabled = false;
    sendButton.querySelector("span").textContent = "ارسال ناشناس";
  }
});
