
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // COMMON HELPERS
    // =====================================

    const $ = id => document.getElementById(id);

    function loadData(key) {
        try {
            const data = JSON.parse(localStorage.getItem(key));
            return Array.isArray(data) ? data : [];
        } catch {
            return [];
        }
    }

    function saveData(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    function makeId() {
        return Date.now() + Math.random().toString(36).slice(2, 8);
    }

    function addText(parent, tag, value, className) {
        const element = document.createElement(tag);
        element.textContent = value;
        if (className) element.className = className;
        parent.appendChild(element);
        return element;
    }

    function formatDate(value) {
        if (!value) return "";
        const date = new Date(value + "T00:00:00");
        return isNaN(date) ? value : date.toLocaleDateString("en-GB");
    }

    function todayKey() {
        const date = new Date();

        return date.getFullYear() + "-" +
            String(date.getMonth() + 1).padStart(2, "0") + "-" +
            String(date.getDate()).padStart(2, "0");
    }

    $("todayDate").textContent = new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(new Date());


    // =====================================
    // NAVIGATION
    // =====================================

    const links = document.querySelectorAll(".sidebar-menu a");
    const sections = document.querySelectorAll(".page-section");

    function showSection(id) {
        const sectionId = id.replace("#", "");

        sections.forEach(section => {
            section.classList.toggle("active", section.id === sectionId);
        });

        links.forEach(link => {
            link.classList.toggle(
                "active",
                link.getAttribute("href") === "#" + sectionId
            );
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    links.forEach(link => {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            showSection(this.getAttribute("href"));
        });
    });

    showSection("#dashboard");


    // =====================================
    // ATTENDANCE
    // =====================================

    let attendance = loadData("studentAttendance");

    attendance = attendance.map(item => ({
        ...item,
        dateKey: item.dateKey || (
            /^\d{4}-\d{2}-\d{2}$/.test(item.date || "")
                ? item.date
                : ""
        )
    }));

    let attendanceChart = null;

    function renderAttendance() {

        const present = attendance.filter(
            x => x.status === "Present"
        ).length;

        const absent = attendance.filter(
            x => x.status === "Absent"
        ).length;

        const total = attendance.length;

        const percentage = total
            ? Math.round((present / total) * 100)
            : 0;

        $("totalClasses").textContent = total;
        $("presentClasses").textContent = present;
        $("absentClasses").textContent = absent;
        $("attendanceTotal").textContent = total;
        $("attendancePercentage").textContent = percentage + "%";

        saveData("studentAttendance", attendance);


        // PREMIUM ATTENDANCE CHART

        const chartCanvas = $("attendanceChart");

        if (chartCanvas && typeof Chart !== "undefined") {

            // Safely destroy previous chart

            const existingChart = Chart.getChart(chartCanvas);

            if (existingChart) {
                existingChart.destroy();
            }

            attendanceChart = new Chart(chartCanvas, {

                type: "doughnut",

                data: {
                    labels: ["Present", "Absent"],

                    datasets: [{
                        data: [present, absent],

                        backgroundColor: [
                            "#8b5cf6",
                            "#22d3ee"
                        ],

                        hoverBackgroundColor: [
                            "#a78bfa",
                            "#67e8f9"
                        ],

                        borderWidth: 0,
                        hoverOffset: 10,
                        borderRadius: 8,
                        spacing: 5
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false,

                    cutout: "76%",

                    animation: {
                        animateRotate: true,
                        duration: 1200
                    },

                    plugins: {

                        legend: {
                            position: "bottom",

                            labels: {
                                color: "#cbd5e1",
                                padding: 20,
                                usePointStyle: true,
                                pointStyle: "circle",

                                font: {
                                    size: 12,
                                    family: "Arial",
                                    weight: "600"
                                }
                            }
                        },

                        tooltip: {
                            backgroundColor: "#171d32",
                            titleColor: "#ffffff",
                            bodyColor: "#cbd5e1",
                            padding: 12,
                            cornerRadius: 10
                        }
                    }
                }
            });
        }


        // ATTENDANCE HISTORY

        const history = $("attendanceHistory");
        history.replaceChildren();

        [...attendance].reverse().forEach(item => {

            const row = document.createElement("div");
            row.className = "record-item";

            const info = document.createElement("div");
            info.className = "record-info";

            addText(
                info,
                "strong",
                item.dateKey
                    ? formatDate(item.dateKey)
                    : (item.date || "Date unavailable")
            );

            const status = addText(
                info,
                "span",
                item.status,
                "status-tag " +
                (item.status === "Present" ? "completed" : "")
            );

            row.append(info, status);
            history.appendChild(row);
        });

        const todayRecord = attendance.find(
            x => x.dateKey === todayKey()
        );

        $("attendanceMessage").textContent = todayRecord
            ? "Today's attendance: " + todayRecord.status
            : "Please mark your attendance for today.";
    }


    function markAttendance(status) {

        const key = todayKey();

        const existing = attendance.find(
            x => x.dateKey === key
        );

        if (existing) {
            existing.status = status;
        } else {
            attendance.push({
                dateKey: key,
                date: formatDate(key),
                status
            });
        }

        renderAttendance();
    }

    $("presentBtn").addEventListener(
        "click",
        () => markAttendance("Present")
    );

    $("absentBtn").addEventListener(
        "click",
        () => markAttendance("Absent")
    );


    // =====================================
    // TIMETABLE
    // =====================================

    let timetable = loadData("studentTimetable");

    function renderTimetable() {

        const container = $("timetableList");
        container.replaceChildren();

        const days = [
            "Monday", "Tuesday", "Wednesday",
            "Thursday", "Friday", "Saturday"
        ];

        const sorted = [...timetable].sort((a, b) => {

            const difference =
                days.indexOf(a.day) - days.indexOf(b.day);

            return difference ||
                a.startTime.localeCompare(b.startTime);
        });

        if (!sorted.length) {
            container.textContent = "No classes added yet.";
            container.className = "record-list empty-state";
            return;
        }

        container.className = "record-list";

        sorted.forEach(item => {

            const row = document.createElement("div");
            row.className = "record-item";

            const info = document.createElement("div");
            info.className = "record-info";

            addText(info, "strong", item.subject);

            addText(
                info,
                "p",
                item.day + " | " +
                item.startTime + " - " + item.endTime
            );

            addText(info, "p", "Teacher: " + item.teacher);

            const actions = document.createElement("div");
            actions.className = "record-actions";

            const remove = addText(
                actions,
                "button",
                "×",
                "icon-btn delete"
            );

            remove.title = "Delete class";

            remove.addEventListener("click", () => {

                timetable = timetable.filter(
                    x => x.id !== item.id
                );

                saveData("studentTimetable", timetable);
                renderTimetable();
            });

            row.append(info, actions);
            container.appendChild(row);
        });
    }

    $("timetableForm").addEventListener("submit", function (event) {

        event.preventDefault();

        const subject = $("subjectName").value.trim();
        const teacher = $("teacherName").value.trim();
        const day = $("classDay").value;
        const startTime = $("startTime").value;
        const endTime = $("endTime").value;

        if (!subject || !teacher || !day || !startTime || !endTime) {
            alert("Please fill all fields.");
            return;
        }

        if (startTime >= endTime) {
            alert("End time must be after start time.");
            return;
        }

        const clash = timetable.some(item =>
            item.day === day &&
            startTime < item.endTime &&
            endTime > item.startTime
        );

        if (clash) {
            alert("This class overlaps with another class.");
            return;
        }

        timetable.push({
            id: makeId(),
            subject,
            teacher,
            day,
            startTime,
            endTime
        });

        saveData("studentTimetable", timetable);
        renderTimetable();
        this.reset();
    });


    // =====================================
    // STUDY PLANNER
    // =====================================

    let tasks = loadData("studentTasks");

    function renderTasks() {

        const container = $("taskList");
        container.replaceChildren();

        if (!tasks.length) {
            container.textContent = "No study tasks yet.";
            container.className = "record-list empty-state";
            return;
        }

        container.className = "record-list";

        tasks.forEach(task => {

            const row = document.createElement("div");
            row.className = "record-item";

            const info = document.createElement("div");
            info.className = "record-info";

            addText(info, "strong", task.name);
            addText(info, "p", "Due: " + formatDate(task.date));

            addText(
                info,
                "span",
                task.priority + " Priority",
                "status-tag " + task.priority.toLowerCase()
            );

            const actions = document.createElement("div");
            actions.className = "record-actions";

            const done = addText(
                actions,
                "button",
                task.completed ? "✓" : "○",
                "icon-btn done"
            );

            done.title = "Toggle completion";

            done.addEventListener("click", () => {

                task.completed = !task.completed;

                saveData("studentTasks", tasks);
                renderTasks();
                updateOverview();
            });

            const remove = addText(
                actions,
                "button",
                "×",
                "icon-btn delete"
            );

            remove.addEventListener("click", () => {

                tasks = tasks.filter(x => x.id !== task.id);

                saveData("studentTasks", tasks);
                renderTasks();
                updateOverview();
            });

            row.append(info, actions);

            if (task.completed) {
                row.style.opacity = "0.65";
                info.querySelector("strong").style.textDecoration =
                    "line-through";
            }

            container.appendChild(row);
        });
    }

    $("taskForm").addEventListener("submit", function (event) {

        event.preventDefault();

        tasks.push({
            id: makeId(),
            name: $("taskName").value.trim(),
            date: $("taskDate").value,
            priority: $("taskPriority").value,
            completed: false
        });

        saveData("studentTasks", tasks);
        renderTasks();
        updateOverview();
        this.reset();
    });


    // =====================================
    // ASSIGNMENTS
    // =====================================

    let assignments = loadData("studentAssignments");

    function renderAssignments() {

        const container = $("assignmentList");
        container.replaceChildren();

        if (!assignments.length) {
            container.textContent = "No assignments yet.";
            container.className = "record-list empty-state";
            return;
        }

        container.className = "record-list";

        assignments.forEach(item => {

            const row = document.createElement("div");
            row.className = "record-item";

            const info = document.createElement("div");
            info.className = "record-info";

            addText(info, "strong", item.title);

            addText(
                info,
                "p",
                item.subject + " | Due: " + formatDate(item.date)
            );

            addText(
                info,
                "span",
                item.submitted ? "Submitted" : "Pending",
                "status-tag " + (item.submitted ? "completed" : "")
            );

            const actions = document.createElement("div");
            actions.className = "record-actions";

            const toggle = addText(
                actions,
                "button",
                "✓",
                "icon-btn done"
            );

            toggle.title = "Toggle submitted status";

            toggle.addEventListener("click", () => {

                item.submitted = !item.submitted;

                saveData("studentAssignments", assignments);
                renderAssignments();
                updateOverview();
            });

            const remove = addText(
                actions,
                "button",
                "×",
                "icon-btn delete"
            );

            remove.addEventListener("click", () => {

                assignments = assignments.filter(
                    x => x.id !== item.id
                );

                saveData("studentAssignments", assignments);
                renderAssignments();
                updateOverview();
            });

            row.append(info, actions);
            container.appendChild(row);
        });
    }

    $("assignmentForm").addEventListener("submit", function (event) {

        event.preventDefault();

        assignments.push({
            id: makeId(),
            title: $("assignmentName").value.trim(),
            subject: $("assignmentSubject").value.trim(),
            date: $("assignmentDate").value,
            submitted: false
        });

        saveData("studentAssignments", assignments);
        renderAssignments();
        updateOverview();
        this.reset();
    });


    // =====================================
    // NOTES
    // =====================================

    let notes = loadData("studentNotes");
    let editingNoteId = null;

    function renderNotes() {

        const container = $("notesList");
        container.replaceChildren();

        if (!notes.length) {
            container.textContent = "No notes saved yet.";
            container.className = "notes-grid empty-state";
            return;
        }

        container.className = "notes-grid";

        notes.forEach(note => {

            const card = document.createElement("div");
            card.className = "note-card";

            addText(card, "h3", note.title);
            addText(card, "p", note.content);

            const actions = document.createElement("div");
            actions.className = "record-actions";

            const edit = addText(
                actions,
                "button",
                "Edit",
                "icon-btn"
            );

            edit.style.width = "auto";
            edit.style.padding = "0 10px";

            edit.addEventListener("click", () => {

                editingNoteId = note.id;

                $("noteTitle").value = note.title;
                $("noteContent").value = note.content;

                $("noteTitle").focus();
                showSection("#notes");
            });

            const remove = addText(
                actions,
                "button",
                "×",
                "icon-btn delete"
            );

            remove.addEventListener("click", () => {

                notes = notes.filter(x => x.id !== note.id);

                saveData("studentNotes", notes);
                renderNotes();
            });

            card.appendChild(actions);
            container.appendChild(card);
        });
    }

    $("noteForm").addEventListener("submit", function (event) {

        event.preventDefault();

        const title = $("noteTitle").value.trim();
        const content = $("noteContent").value.trim();

        if (editingNoteId) {

            const note = notes.find(
                x => x.id === editingNoteId
            );

            if (note) {
                note.title = title;
                note.content = content;
            }

            editingNoteId = null;

        } else {

            notes.push({
                id: makeId(),
                title,
                content
            });
        }

        saveData("studentNotes", notes);
        renderNotes();
        this.reset();
    });


    // =====================================
    // EXAMS
    // =====================================

    let exams = loadData("studentExams");

    function renderExams() {

        const container = $("examList");
        container.replaceChildren();

        if (!exams.length) {
            container.textContent = "No exams added yet.";
            container.className = "record-list empty-state";
            return;
        }

        container.className = "record-list";

        [...exams]
            .sort((a, b) => a.date.localeCompare(b.date))
            .forEach(exam => {

                const row = document.createElement("div");
                row.className = "record-item";

                const info = document.createElement("div");
                info.className = "record-info";

                addText(info, "strong", exam.subject);

                addText(
                    info,
                    "p",
                    formatDate(exam.date) + " | " + exam.time
                );

                const remove = addText(
                    row,
                    "button",
                    "×",
                    "icon-btn delete"
                );

                remove.addEventListener("click", () => {

                    exams = exams.filter(
                        x => x.id !== exam.id
                    );

                    saveData("studentExams", exams);
                    renderExams();
                    updateOverview();
                });

                row.prepend(info);
                container.appendChild(row);
            });
    }

    $("examForm").addEventListener("submit", function (event) {

        event.preventDefault();

        exams.push({
            id: makeId(),
            subject: $("examSubject").value.trim(),
            date: $("examDate").value,
            time: $("examTime").value
        });

        saveData("studentExams", exams);
        renderExams();
        updateOverview();
        this.reset();
    });


    // =====================================
    // GOALS
    // =====================================

    let goals = loadData("studentGoals");

    function renderGoals() {

        const container = $("goalList");
        container.replaceChildren();

        if (!goals.length) {
            container.textContent = "No goals added yet.";
            container.className = "record-list empty-state";
            return;
        }

        container.className = "record-list";

        goals.forEach(goal => {

            const row = document.createElement("div");
            row.className = "record-item";

            const info = document.createElement("div");
            info.className = "record-info";

            addText(info, "strong", goal.name);

            addText(
                info,
                "p",
                goal.progress + " of " + goal.target + " completed"
            );

            const track = document.createElement("div");
            track.className = "progress-track";

            const fill = document.createElement("div");
            fill.className = "progress-fill";

            fill.style.width =
                Math.min(100, goal.progress / goal.target * 100) + "%";

            track.appendChild(fill);
            info.appendChild(track);

            const actions = document.createElement("div");
            actions.className = "record-actions";

            const increment = addText(
                actions,
                "button",
                "+1",
                "icon-btn done"
            );

            increment.addEventListener("click", () => {

                if (goal.progress < goal.target) {
                    goal.progress++;

                    saveData("studentGoals", goals);
                    renderGoals();
                }
            });

            const remove = addText(
                actions,
                "button",
                "×",
                "icon-btn delete"
            );

            remove.addEventListener("click", () => {

                goals = goals.filter(x => x.id !== goal.id);

                saveData("studentGoals", goals);
                renderGoals();
            });

            row.append(info, actions);
            container.appendChild(row);
        });
    }

    $("goalForm").addEventListener("submit", function (event) {

        event.preventDefault();

        goals.push({
            id: makeId(),
            name: $("goalName").value.trim(),
            target: Number($("goalTarget").value),
            progress: 0
        });

        saveData("studentGoals", goals);
        renderGoals();
        this.reset();
    });


    // =====================================
    // DASHBOARD OVERVIEW
    // =====================================

    function updateOverview() {

        const pending = tasks.filter(
            x => !x.completed
        ).length;

        const completed = tasks.filter(
            x => x.completed
        ).length;

        const totalTasks = tasks.length;

        $("pendingTasks").textContent = pending;
        $("totalAssignments").textContent = assignments.length;

        $("focusCompleted").textContent = completed;
        $("focusPending").textContent = pending;

        const percentage = totalTasks
            ? Math.round(completed / totalTasks * 100)
            : 0;

        $("focusProgressBar").style.width = percentage + "%";

        $("focusProgressText").textContent =
            percentage + "% completed";

        const upcoming = $("upcomingActivities");
        upcoming.replaceChildren();

        const today = todayKey();

        const activities = [

            ...tasks
                .filter(x => !x.completed && x.date >= today)
                .map(x => ({
                    title: x.name,
                    date: x.date,
                    type: "Study task"
                })),

            ...assignments
                .filter(x => !x.submitted && x.date >= today)
                .map(x => ({
                    title: x.title,
                    date: x.date,
                    type: "Assignment"
                })),

            ...exams
                .filter(x => x.date >= today)
                .map(x => ({
                    title: x.subject,
                    date: x.date,
                    type: "Exam"
                }))

        ].sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 6);

        if (!activities.length) {
            upcoming.textContent = "No upcoming activities yet.";
            return;
        }

        activities.forEach(item => {

            const row = document.createElement("div");
            row.className = "record-item";

            const info = document.createElement("div");
            info.className = "record-info";

            addText(info, "strong", item.title);

            addText(
                info,
                "p",
                item.type + " | " + formatDate(item.date)
            );

            row.appendChild(info);
            upcoming.appendChild(row);
        });
    }


    // =====================================
    // INITIAL DISPLAY
    // =====================================

    renderAttendance();
    renderTimetable();
    renderTasks();
    renderAssignments();
    renderNotes();
    renderExams();
    renderGoals();
    updateOverview();

});
