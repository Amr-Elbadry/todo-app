/* ==========================================================================
   مِنجاز — منطق التطبيق
   كل الحالة في مصفوفة واحدة، وبتتحفظ في localStorage بعد كل تغيير.
   ========================================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "minjaz.tasks.v1";
  var FILTERS = ["all", "open", "done"];

  var listEl = document.getElementById("task-list");
  var formEl = document.getElementById("composer");
  var inputEl = document.getElementById("task-input");
  var remainingEl = document.getElementById("remaining");
  var progressEl = document.getElementById("progress-fill");
  var progressWrapEl = document.querySelector(".progress");
  var emptyEl = document.getElementById("empty");
  var emptyTitleEl = document.getElementById("empty-title");
  var emptyTextEl = document.getElementById("empty-text");
  var footEl = document.getElementById("board-foot");
  var clearDoneEl = document.getElementById("clear-done");
  var toastEl = document.getElementById("toast");
  var toastTextEl = document.getElementById("toast-text");
  var toastActionEl = document.getElementById("toast-action");
  var chipEls = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var statTotalEl = document.getElementById("stat-total");
  var statOpenEl = document.getElementById("stat-open");
  var statDoneEl = document.getElementById("stat-done");
  var countEls = {};
  Array.prototype.forEach.call(document.querySelectorAll(".chip__count"), function (el) {
    countEls[el.getAttribute("data-count")] = el;
  });

  var tasks = loadTasks();
  var activeFilter = "all";
  var toastTimer = null;
  var toastAction = null;

  /* ---------- التخزين ---------- */

  function loadTasks() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(function (item) {
          return item && typeof item.text === "string" && item.text.trim() !== "";
        })
        .map(function (item) {
          return {
            id: typeof item.id === "string" ? item.id : makeId(),
            text: item.text.trim().slice(0, 140),
            done: item.done === true,
            createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now()
          };
        });
    } catch (error) {
      return [];
    }
  }

  function saveTasks() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      showToast("مش قادر أحفظ المهام على الجهاز");
    }
  }

  function makeId() {
    return "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ---------- الأدوات ---------- */

  function countBy(filterName) {
    if (filterName === "open") {
      return tasks.filter(function (task) { return !task.done; }).length;
    }
    if (filterName === "done") {
      return tasks.filter(function (task) { return task.done; }).length;
    }
    return tasks.length;
  }

  function visibleTasks() {
    if (activeFilter === "open") {
      return tasks.filter(function (task) { return !task.done; });
    }
    if (activeFilter === "done") {
      return tasks.filter(function (task) { return task.done; });
    }
    return tasks;
  }

  function remainingText() {
    var open = countBy("open");
    if (tasks.length === 0) return "لسه مفيش مهام";
    if (open === 0) return "كل حاجة خلصت";
    if (open === 1) return "فاضل مهمة واحدة";
    if (open === 2) return "فاضل مهمتين";
    if (open <= 10) return "فاضل " + open + " مهام";
    return "فاضل " + open + " مهمة";
  }

  /* ---------- الرسم ---------- */

  function render() {
    listEl.textContent = "";
    var items = visibleTasks();
    items.forEach(function (task) {
      listEl.appendChild(taskElement(task));
    });

    updateMeta();
    renderEmptyState(items.length);
  }

  function taskElement(task) {
    var li = document.createElement("li");
    li.className = "task" + (task.done ? " is-done" : "");
    li.setAttribute("data-id", task.id);

    var label = document.createElement("label");
    label.className = "task__label";

    var input = document.createElement("input");
    input.className = "task__input";
    input.type = "checkbox";
    input.checked = task.done;
    input.addEventListener("change", function () {
      toggleTask(task.id);
    });

    var box = document.createElement("span");
    box.className = "task__box";
    box.setAttribute("aria-hidden", "true");
    box.innerHTML =
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" ' +
      'stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.4 4.4L19 6.6"/></svg>';

    var text = document.createElement("span");
    text.className = "task__text";
    text.textContent = task.text;

    label.appendChild(input);
    label.appendChild(box);
    label.appendChild(text);

    var del = document.createElement("button");
    del.className = "task__del";
    del.type = "button";
    del.setAttribute("aria-label", "حذف المهمة: " + task.text);
    del.innerHTML =
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 7h16M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7M6.5 7l.9 12.1A1.6 1.6 0 0 0 9 20.7h6a1.6 1.6 0 0 0 1.6-1.6L17.5 7"/></svg>';
    del.addEventListener("click", function () {
      deleteTask(task.id);
    });

    li.appendChild(label);
    li.appendChild(del);
    return li;
  }

  function updateMeta() {
    FILTERS.forEach(function (name) {
      if (countEls[name]) countEls[name].textContent = String(countBy(name));
    });

    remainingEl.textContent = remainingText();
    remainingEl.hidden = tasks.length === 0;
    progressWrapEl.hidden = tasks.length === 0;

    var total = tasks.length;
    var done = countBy("done");

    if (statTotalEl) statTotalEl.textContent = String(total);
    if (statOpenEl) statOpenEl.textContent = String(countBy("open"));
    if (statDoneEl) statDoneEl.textContent = String(done);
    var percent = total === 0 ? 0 : Math.round((done / total) * 100);
    progressEl.style.width = percent + "%";

    footEl.hidden = total === 0;
    clearDoneEl.hidden = done === 0;
  }

  function renderEmptyState(visibleCount) {
    if (visibleCount > 0) {
      emptyEl.hidden = true;
      return;
    }

    var copy = {
      all: {
        title: "مفيش مهام لسه",
        text: "ابدأ بأول مهمة ليك من الصندوق اللي فوق، وهتلاقيها هنا."
      },
      open: {
        title: "مفيش مهام مفتوحة",
        text: "كل اللي عندك خلص. خد بريك صغير، انت تستاهله."
      },
      done: {
        title: "لسه مفيش حاجة خلصت",
        text: "علّم على أول مهمة لما تخلصها، وهتلاقيها في القايمة دي."
      }
    }[activeFilter];

    emptyTitleEl.textContent = copy.title;
    emptyTextEl.textContent = copy.text;
    emptyEl.hidden = false;
  }

  /* ---------- العمليات ---------- */

  function addTask(rawText) {
    var text = rawText.trim().replace(/\s+/g, " ");
    if (!text) {
      inputEl.focus();
      showToast("اكتب اسم المهمة الأول");
      return;
    }

    tasks.unshift({
      id: makeId(),
      text: text.slice(0, 140),
      done: false,
      createdAt: Date.now()
    });

    saveTasks();

    if (activeFilter === "done") {
      setFilter("all");
    } else {
      render();
    }

    inputEl.value = "";
    inputEl.focus();
    showToast("تمت إضافة المهمة");
  }

  function toggleTask(id) {
    var task = findTask(id);
    if (!task) return;

    task.done = !task.done;
    saveTasks();

    if (activeFilter === "all") {
      var li = listEl.querySelector('[data-id="' + id + '"]');
      if (li) li.classList.toggle("is-done", task.done);
      updateMeta();
    } else {
      render();
    }

    showToast(task.done ? "المهمة خلصت" : "رجعت المهمة للمفتوحة");
  }

  function deleteTask(id) {
    var index = tasks.findIndex(function (task) { return task.id === id; });
    if (index === -1) return;

    var li = listEl.querySelector('[data-id="' + id + '"]');

    function commit() {
      var removed = tasks.splice(index, 1)[0];
      saveTasks();
      render();
      showToast("تم حذف المهمة", {
        label: "تراجع",
        run: function () {
          tasks.splice(index, 0, removed);
          saveTasks();
          render();
          showToast("رجعت المهمة زي ما كانت");
        }
      });
    }

    if (li) {
      li.classList.add("is-leaving");
      window.setTimeout(commit, 160);
    } else {
      commit();
    }
  }

  function clearCompleted() {
    var done = tasks.filter(function (task) { return task.done; });
    if (done.length === 0) return;

    var removed = [];
    tasks.forEach(function (task, index) {
      if (task.done) removed.push({ task: task, index: index });
    });

    tasks = tasks.filter(function (task) { return !task.done; });
    saveTasks();
    render();

    showToast("تم حذف المهام المنجزة", {
      label: "تراجع",
      run: function () {
        removed.forEach(function (entry) {
          tasks.splice(entry.index, 0, entry.task);
        });
        saveTasks();
        render();
        showToast("رجعت المهام المنجزة");
      }
    });
  }

  function findTask(id) {
    for (var i = 0; i < tasks.length; i += 1) {
      if (tasks[i].id === id) return tasks[i];
    }
    return null;
  }

  /* ---------- الفلترة ---------- */

  function setFilter(name) {
    activeFilter = name;
    chipEls.forEach(function (chip) {
      var isActive = chip.getAttribute("data-filter") === name;
      chip.classList.toggle("is-active", isActive);
      chip.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
    render();
  }

  /* ---------- التوست ---------- */

  function showToast(message, action) {
    toastTextEl.textContent = message;
    toastAction = action || null;

    if (toastAction) {
      toastActionEl.hidden = false;
      toastActionEl.textContent = toastAction.label;
    } else {
      toastActionEl.hidden = true;
    }

    toastEl.hidden = false;
    toastEl.style.animation = "none";
    // إعادة تشغيل حركة الظهور
    void toastEl.offsetWidth;
    toastEl.style.animation = "";

    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, toastAction ? 6000 : 3200);
  }

  function hideToast() {
    toastEl.hidden = true;
    toastAction = null;
  }

  /* ---------- الأحداث ---------- */

  formEl.addEventListener("submit", function (event) {
    event.preventDefault();
    addTask(inputEl.value);
  });

  inputEl.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && inputEl.value !== "") {
      inputEl.value = "";
    }
  });

  chipEls.forEach(function (chip) {
    chip.addEventListener("click", function () {
      setFilter(chip.getAttribute("data-filter"));
    });
  });

  clearDoneEl.addEventListener("click", clearCompleted);

  toastActionEl.addEventListener("click", function () {
    var action = toastAction;
    hideToast();
    if (action && typeof action.run === "function") action.run();
  });

  /* ---------- التاريخ ---------- */

  function renderDate() {
    var el = document.getElementById("today");
    if (!el) return;
    try {
      el.textContent = new Intl.DateTimeFormat("ar-EG", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date());
    } catch (error) {
      el.textContent = new Date().toLocaleDateString("ar-EG");
    }
  }

  /* ---------- البدء ---------- */

  renderDate();
  render();
})();
