const form = document.getElementById("subject-form");
const formTitle = document.getElementById("form-title");
const nameInput = document.getElementById("subject-name");
const studentsInput = document.getElementById("subject-students");
const formMessage = document.getElementById("form-message");
const submitButton = document.getElementById("submit-button");
const cancelEditButton = document.getElementById("cancel-edit");
const clearAllButton = document.getElementById("clear-all");
const emptySubjects = document.getElementById("empty-subjects");
const subjectTable = document.getElementById("subject-table");
const subjectBody = document.getElementById("subject-body");
const slotForm = document.getElementById("slot-form");
const slotDayInput = document.getElementById("slot-day");
const slotTimeInput = document.getElementById("slot-time");
const slotMessage = document.getElementById("slot-message");
const emptySlots = document.getElementById("empty-slots");
const slotTable = document.getElementById("slot-table");
const slotBody = document.getElementById("slot-body");
const generateButton = document.getElementById("generate");
const generateMessage = document.getElementById("generate-message");
const results = document.getElementById("results");
const visual = document.getElementById("visual");
const summary = document.getElementById("summary");
const graphBox = document.getElementById("graph");
const graphCaption = document.getElementById("graph-caption");
const legend = document.getElementById("legend");
const progressBar = document.getElementById("progress-bar");
const restartButton = document.getElementById("restart");
const backButton = document.getElementById("back");
const playButton = document.getElementById("play");
const nextButton = document.getElementById("next");
const finishButton = document.getElementById("finish");
const stepCount = document.getElementById("step-count");
const stepTitle = document.getElementById("step-title");
const stepText = document.getElementById("step-text");
const codeLines = document.querySelectorAll(".code [data-line]");
const orderPlaceholder = document.getElementById("order-placeholder");
const orderTable = document.getElementById("order-table");
const orderBody = document.getElementById("order-body");
const timetable = document.getElementById("timetable");
const noConflicts = document.getElementById("no-conflicts");
const conflictTable = document.getElementById("conflict-table");
const conflictBody = document.getElementById("conflict-body");

const SLOT_COLORS = [
    "#2563eb", "#c2410c", "#047857", "#be123c", "#7c3aed",
    "#0e7490", "#a16207", "#be185d", "#4d7c0f", "#475569",
];
const GRAPH_HINT = "Point to or tap a vertex or edge to see its conflict.";
const PLAY_DELAY = 1300;

let subjects = [];
let timeSlots = [];
let editingIndex = null;
let requestId = 0; // lets an old response be ignored if the subjects changed meanwhile

let result = null;
let steps = [];
let currentStep = 0;
let playTimer = null;
let vertexElements = new Map();
let edgeElements = [];

function showMessage(element, text) {
    element.textContent = text;
    element.hidden = !text;
}

function cleanText(text) {
    return text.trim().replace(/\s+/g, " ");
}

function parseStudents(text) {
    // Roll numbers ignore case, and repeated ones are kept once.
    const rolls = text.split(",").map((roll) => cleanText(roll).toUpperCase()).filter(Boolean);
    return [...new Set(rolls)];
}

function plural(count, word) {
    return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function slotColor(color) {
    // After the fixed colors run out, spread further hues around the color wheel.
    return SLOT_COLORS[color] || `hsl(${(color * 137.5) % 360} 60% 36%)`;
}

function slotName(color) {
    return `Slot ${color + 1}`;
}

function slotLabel({ day, time }) {
    return `${day} — ${time}`;
}

function clearResults() {
    requestId += 1;
    stopPlaying();
    generateButton.disabled = false;
    generateButton.textContent = "Generate Timetable";
    results.hidden = true;
    showMessage(formMessage, "");
    showMessage(slotMessage, "");
    showMessage(generateMessage, "");
}

function resetForm() {
    editingIndex = null;
    form.reset();
    formTitle.textContent = "Add Exams";
    submitButton.textContent = "Add Exam";
    cancelEditButton.hidden = true;
}

function startEditing(index) {
    editingIndex = index;
    nameInput.value = subjects[index].name;
    studentsInput.value = subjects[index].students.join(", ");
    formTitle.textContent = "Edit Exam";
    submitButton.textContent = "Save Changes";
    cancelEditButton.hidden = false;
    showMessage(formMessage, "");
    renderSubjects();
    nameInput.focus();
}

function deleteSubject(index) {
    subjects.splice(index, 1);
    if (editingIndex === index) {
        resetForm();
    } else if (editingIndex > index) {
        editingIndex -= 1;
    }
    clearResults();
    renderSubjects();
}

function deleteSlot(index) {
    timeSlots.splice(index, 1);
    clearResults();
    renderSlots();
}

function createActionButton(label, ariaLabel, onClick, className = "row-action") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.setAttribute("aria-label", ariaLabel);
    button.addEventListener("click", onClick);
    return button;
}

function createActionCell(...buttons) {
    const cell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(...buttons);
    cell.append(actions);
    return cell;
}

function renderSubjects() {
    subjectBody.replaceChildren();
    subjectTable.hidden = subjects.length === 0;
    emptySubjects.hidden = subjects.length > 0;
    clearAllButton.hidden = subjects.length === 0;

    subjects.forEach((subject, index) => {
        const row = document.createElement("tr");
        const name = document.createElement("td");
        const students = document.createElement("td");

        row.classList.toggle("editing", index === editingIndex);
        name.className = "row-name";
        name.textContent = subject.name;
        subject.students.forEach((student) => {
            const chip = document.createElement("span");
            chip.className = "student-chip";
            chip.textContent = student;
            students.append(chip);
        });

        row.append(name, students, createActionCell(
            createActionButton("Edit", `Edit ${subject.name}`, () => startEditing(index)),
            createActionButton("Remove", `Remove ${subject.name}`, () => deleteSubject(index), "row-action danger"),
        ));
        subjectBody.append(row);
    });
}

function renderSlots() {
    slotBody.replaceChildren();
    slotTable.hidden = timeSlots.length === 0;
    emptySlots.hidden = timeSlots.length > 0;

    timeSlots.forEach((slot, index) => {
        const row = document.createElement("tr");
        const number = document.createElement("td");
        const label = document.createElement("td");

        number.textContent = index + 1;
        label.className = "row-name";
        label.textContent = slotLabel(slot);

        row.append(number, label, createActionCell(
            createActionButton("Remove", `Remove ${slotLabel(slot)}`, () => deleteSlot(index), "row-action danger"),
        ));
        slotBody.append(row);
    });
}

function buildSteps(data) {
    const edgeCount = data.conflicts.length;
    const list = [
        {
            kind: "vertices",
            title: "Create the vertices",
            text: `Each subject becomes one vertex, so the graph has ${data.subjects.length} ${data.subjects.length === 1 ? "vertex" : "vertices"}.`,
            lines: [0],
            assigned: 0,
        },
        {
            kind: "edges",
            title: "Add the edges",
            text: edgeCount
                ? `Subjects that share a student are joined by an edge, giving ${plural(edgeCount, "edge")}. Joined subjects must get different colors.`
                : "No subjects share a student, so the graph has no edges.",
            lines: [0],
            assigned: 0,
        },
        {
            kind: "sort",
            title: "Sort by degree",
            text: "A vertex's degree is its number of edges. The Greedy order colors the most conflicted subjects first, because they are the hardest to place.",
            lines: [1],
            assigned: 0,
        },
    ];

    data.steps.forEach((step, index) => {
        const usedNames = step.used.map(slotName).join(", ");
        let checkText;
        if (step.neighbours.length === 0) {
            checkText = `${step.subject} has no neighbours, so no color is blocked.`;
        } else if (step.used.length === 0) {
            checkText = `${step.subject} has neighbours ${step.neighbours.join(", ")}, but none are colored yet, so no color is blocked.`;
        } else {
            checkText = `${step.subject} has neighbours ${step.neighbours.join(", ")}. Blocked colors: ${usedNames}.`;
        }

        list.push({
            kind: "check",
            title: `Check the neighbours of ${step.subject}`,
            text: checkText,
            lines: [2, 3],
            subject: step.subject,
            neighbours: step.neighbours,
            assigned: index,
        });
        list.push({
            kind: "assign",
            title: `Color ${step.subject}`,
            text: `${slotName(step.color)} is the smallest color not blocked, so ${step.subject} gets ${slotName(step.color)} (${data.timetable[step.color].time}). This choice is final and is never changed.`,
            lines: [4, 5],
            subject: step.subject,
            neighbours: step.neighbours,
            assigned: index + 1,
        });
    });

    list.push({
        kind: "done",
        title: "Timetable complete",
        text: `Each color becomes one time slot, so the timetable uses ${plural(data.total_slots, "slot")}. No two joined subjects share a color, so no student has a clash.`,
        lines: [6],
        assigned: data.steps.length,
    });
    return list;
}

function createSvg(tag, attributes = {}) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
}

function shorten(text, limit) {
    return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function clearInspection() {
    edgeElements.forEach(({ group }) => group.classList.remove("inspected"));
    graphCaption.textContent = GRAPH_HINT;
}

function inspectVertex(subject) {
    clearInspection();
    const { neighbours } = result.steps.find((step) => step.subject === subject);
    edgeElements.filter(({ pair }) => pair.includes(subject)).forEach(({ group }) => group.classList.add("inspected"));
    graphCaption.textContent = neighbours.length
        ? `${subject} conflicts with ${neighbours.join(", ")}.`
        : `${subject} has no conflicts.`;
}

function inspectEdge(edge) {
    clearInspection();
    edge.group.classList.add("inspected");
    graphCaption.textContent = `${edge.pair.join(" and ")} share ${edge.students.join(", ")}.`;
}

function addInspection(element, inspect) {
    ["mouseenter", "focus", "click"].forEach((type) => element.addEventListener(type, inspect));
    ["mouseleave", "blur"].forEach((type) => element.addEventListener(type, clearInspection));
}

function renderGraph(data) {
    // A narrow layout keeps the labels readable on phones.
    const narrow = graphBox.clientWidth < 480;
    const width = narrow ? 460 : 640;
    const height = narrow ? 400 : 460;
    const orbit = narrow ? 115 : 160;
    const labelLimit = narrow ? 12 : 14;
    const radius = data.subjects.length > 16 ? 14 : 19;
    const centerX = width / 2;
    const centerY = height / 2;

    const svg = createSvg("svg", {
        viewBox: `0 0 ${width} ${height}`,
        role: "img",
        "aria-label": "Conflict graph of the subjects",
    });
    const edgeLayer = createSvg("g");
    const vertexLayer = createSvg("g");
    svg.append(edgeLayer, vertexLayer);

    const positions = new Map();
    data.subjects.forEach((subject, index) => {
        const angle = (index / data.subjects.length) * 2 * Math.PI - Math.PI / 2;
        const distance = data.subjects.length === 1 ? 0 : orbit;
        positions.set(subject, { angle, x: centerX + distance * Math.cos(angle), y: centerY + distance * Math.sin(angle) });
    });

    edgeElements = data.conflicts.map((conflict) => {
        const [first, second] = conflict.subjects.map((subject) => positions.get(subject));
        const points = { x1: first.x, y1: first.y, x2: second.x, y2: second.y };
        const group = createSvg("g", { class: "edge" });
        group.append(createSvg("line", { ...points, class: "edge-line" }), createSvg("line", { ...points, class: "edge-target" }));
        edgeLayer.append(group);

        const edge = { group, pair: conflict.subjects, students: conflict.students };
        addInspection(group, () => inspectEdge(edge));
        return edge;
    });

    vertexElements = new Map();
    data.subjects.forEach((subject) => {
        const { angle, x, y } = positions.get(subject);
        const group = createSvg("g", { class: "vertex", tabindex: "0", "aria-label": subject });
        const title = createSvg("title");
        const circle = createSvg("circle", { cx: x, cy: y, r: radius });
        const number = createSvg("text", { x, y, class: "vertex-number" });
        const reach = radius + 10;
        const cosine = Math.cos(angle);
        const anchor = Math.abs(cosine) < 0.2 ? "middle" : cosine > 0 ? "start" : "end";
        const onlyVertex = data.subjects.length === 1;
        const label = createSvg("text", {
            x: x + (onlyVertex ? 0 : reach * cosine),
            y: y + (onlyVertex ? reach : reach * Math.sin(angle)),
            class: "vertex-label",
            "text-anchor": onlyVertex ? "middle" : anchor,
        });

        title.textContent = subject;
        label.textContent = shorten(subject, labelLimit);
        group.append(title, circle, number, label);
        vertexLayer.append(group);
        vertexElements.set(subject, { group, circle, number });
        addInspection(group, () => inspectVertex(subject));
    });

    graphBox.replaceChildren(svg);
    clearInspection();
}

function renderOrder(data) {
    orderBody.replaceChildren();
    data.order.forEach(({ subject, degree }, index) => {
        const row = document.createElement("tr");
        const slot = document.createElement("td");

        [index + 1, subject, degree].forEach((value) => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.append(cell);
        });
        row.append(slot);
        row.dataset.subject = subject;
        orderBody.append(row);
    });
}

function renderTimetable(data) {
    timetable.replaceChildren();
    data.timetable.forEach(({ slot, time, subjects: slotSubjects }) => {
        const card = document.createElement("article");
        const heading = document.createElement("h3");
        const slotTime = document.createElement("span");
        const list = document.createElement("ul");

        card.className = "slot";
        heading.textContent = `Slot ${slot}`;
        slotTime.className = "slot-time";
        slotTime.textContent = time;
        heading.append(slotTime);
        heading.style.background = slotColor(slot - 1);
        slotSubjects.forEach((subject) => {
            const item = document.createElement("li");
            item.textContent = subject;
            list.append(item);
        });

        card.append(heading, list);
        timetable.append(card);
    });
}

function renderConflicts(data) {
    conflictBody.replaceChildren();
    data.conflicts.forEach((conflict) => {
        const row = document.createElement("tr");
        [conflict.subjects.join(" – "), conflict.students.join(", ")].forEach((value) => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.append(cell);
        });
        conflictBody.append(row);
    });
    noConflicts.hidden = data.conflicts.length > 0;
    conflictTable.hidden = data.conflicts.length === 0;
}

function createSlotChip(color, showTime = false) {
    const chip = document.createElement("span");
    chip.className = "slot-chip";
    chip.textContent = showTime ? `${slotName(color)}: ${result.timetable[color].time}` : slotName(color);
    chip.style.background = slotColor(color);
    return chip;
}

function updateStep() {
    const step = steps[currentStep];
    const colors = new Map(result.steps.slice(0, step.assigned).map(({ subject, color }) => [subject, color]));
    const isFocused = step.kind === "check" || step.kind === "assign";

    graphBox.classList.toggle("hide-edges", step.kind === "vertices");

    vertexElements.forEach(({ group, circle, number }, subject) => {
        const colored = colors.has(subject);
        circle.style.fill = colored ? slotColor(colors.get(subject)) : "";
        number.textContent = colored ? colors.get(subject) + 1 : "";
        group.classList.toggle("colored", colored);
        group.classList.toggle("current", isFocused && subject === step.subject);
        group.classList.toggle("neighbour", step.kind === "check" && step.neighbours.includes(subject));
    });

    edgeElements.forEach(({ group, pair }) => {
        group.classList.toggle("active", isFocused && pair.includes(step.subject));
    });

    legend.replaceChildren(...[...new Set(colors.values())].sort((a, b) => a - b).map((color) => createSlotChip(color, true)));

    stepCount.textContent = `Step ${currentStep + 1} of ${steps.length}`;
    stepTitle.textContent = step.title;
    stepText.textContent = step.text;
    progressBar.style.width = `${((currentStep + 1) / steps.length) * 100}%`;
    codeLines.forEach((line) => line.classList.toggle("active", step.lines.includes(Number(line.dataset.line))));

    const sorted = currentStep >= 2;
    orderPlaceholder.hidden = sorted;
    orderTable.hidden = !sorted;
    orderBody.querySelectorAll("tr").forEach((row) => {
        const subject = row.dataset.subject;
        const cell = row.lastElementChild;
        row.classList.toggle("current", isFocused && subject === step.subject);
        cell.replaceChildren(colors.has(subject) ? createSlotChip(colors.get(subject)) : "–");
    });

    const atStart = currentStep === 0;
    const atEnd = currentStep === steps.length - 1;
    restartButton.disabled = atStart;
    backButton.disabled = atStart;
    nextButton.disabled = atEnd;
    finishButton.disabled = atEnd;
}

function goToStep(index) {
    currentStep = index;
    updateStep();
}

function stopPlaying() {
    clearInterval(playTimer);
    playTimer = null;
    playButton.textContent = "Play";
}

function startPlaying() {
    if (currentStep === steps.length - 1) {
        goToStep(0);
    }
    playButton.textContent = "Pause";
    playTimer = setInterval(() => {
        goToStep(currentStep + 1);
        if (currentStep === steps.length - 1) {
            stopPlaying();
        }
    }, PLAY_DELAY);
}

function renderResults(data) {
    result = data;
    steps = buildSteps(data);
    results.hidden = false;

    summary.textContent = `${plural(data.subjects.length, "subject")} · ${plural(data.conflicts.length, "conflict")} · ${plural(data.total_slots, "slot")}`;
    renderGraph(data);
    renderOrder(data);
    renderTimetable(data);
    renderConflicts(data);
    goToStep(0);
    visual.scrollIntoView({ block: "start" });
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = cleanText(nameInput.value);
    const students = parseStudents(studentsInput.value);
    const isDuplicate = subjects.some((subject, index) => (
        index !== editingIndex && subject.name.toLowerCase() === name.toLowerCase()
    ));

    if (!name) {
        showMessage(formMessage, "Enter an exam code or name.");
        nameInput.focus();
    } else if (isDuplicate) {
        showMessage(formMessage, `${name} has already been added.`);
        nameInput.focus();
    } else if (students.length === 0) {
        showMessage(formMessage, "Enter at least one student ID.");
        studentsInput.focus();
    } else {
        if (editingIndex === null) {
            subjects.push({ name, students });
        } else {
            subjects[editingIndex] = { name, students };
        }
        resetForm();
        clearResults();
        renderSubjects();
        nameInput.focus();
    }
});

slotForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const slot = { day: cleanText(slotDayInput.value), time: cleanText(slotTimeInput.value) };
    const label = slotLabel(slot).toLowerCase();

    if (!slot.day) {
        showMessage(slotMessage, "Enter a day or date.");
        slotDayInput.focus();
    } else if (!slot.time) {
        showMessage(slotMessage, "Enter a time.");
        slotTimeInput.focus();
    } else if (timeSlots.some((existing) => slotLabel(existing).toLowerCase() === label)) {
        showMessage(slotMessage, `${slotLabel(slot)} has already been added.`);
        slotDayInput.focus();
    } else {
        timeSlots.push(slot);
        slotForm.reset();
        clearResults();
        renderSlots();
        slotDayInput.focus();
    }
});

cancelEditButton.addEventListener("click", () => {
    resetForm();
    showMessage(formMessage, "");
    renderSubjects();
});

clearAllButton.addEventListener("click", () => {
    if (confirm("Remove all exams?")) {
        subjects = [];
        resetForm();
        clearResults();
        renderSubjects();
        nameInput.focus();
    }
});

generateButton.addEventListener("click", async () => {
    clearResults();
    const currentRequest = requestId;
    generateButton.disabled = true;
    generateButton.textContent = "Generating...";

    try {
        const response = await fetch("/api/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subjects, slots: timeSlots }),
        });
        const data = await response.json();
        if (currentRequest !== requestId) return;

        if (response.ok) {
            renderResults(data);
        } else {
            showMessage(generateMessage, data.error);
        }
    } catch {
        if (currentRequest !== requestId) return;
        showMessage(generateMessage, "Could not reach the server. Check that the app is still running.");
    }

    generateButton.disabled = false;
    generateButton.textContent = "Generate Timetable";
});

restartButton.addEventListener("click", () => {
    stopPlaying();
    goToStep(0);
});

backButton.addEventListener("click", () => {
    stopPlaying();
    goToStep(currentStep - 1);
});

nextButton.addEventListener("click", () => {
    stopPlaying();
    goToStep(currentStep + 1);
});

finishButton.addEventListener("click", () => {
    stopPlaying();
    goToStep(steps.length - 1);
});

playButton.addEventListener("click", () => {
    if (playTimer === null) {
        startPlaying();
    } else {
        stopPlaying();
    }
});
