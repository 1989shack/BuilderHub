
/* =========================================
   BUILDERHUB
   B — Projects Controller
   ========================================= */

document.addEventListener("DOMContentLoaded", function () {

    const projects = window.BUILDERHUB_PROJECTS || [];

    const byId = (id) => document.getElementById(id);


    // -------------------------------------
    // SHARED NAVIGATION
    // -------------------------------------

    const menuToggle = byId("menuToggle");
    const mainNavigation = byId("mainNavigation");

    if (menuToggle && mainNavigation) {

        menuToggle.addEventListener("click", function () {

            const opened = mainNavigation.classList.toggle("is-open");

            menuToggle.setAttribute(
                "aria-expanded",
                String(opened)
            );
        });

        mainNavigation.querySelectorAll("a").forEach(link => {

            link.addEventListener("click", function () {

                mainNavigation.classList.remove("is-open");

                menuToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );
            });
        });
    }


    // -------------------------------------
    // COPYRIGHT YEAR
    // -------------------------------------

    const year = byId("currentYear");

    if (year) {
        year.textContent = new Date().getFullYear();
    }


    // -------------------------------------
    // SAFE HTML OUTPUT
    // -------------------------------------

    function escapeHTML(value) {

        return String(value ?? "").replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[character]
        );
    }


    // -------------------------------------
    // PROJECT FORMATTING
    // -------------------------------------

    function formatBudget(project) {

        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: project.currency || "USD",
            maximumFractionDigits: 0
        }).format(project.budget);
    }


    // =====================================
    // B.3 — PROJECT LISTING AND FILTERS
    // =====================================

    const projectList = byId("projectList");

    if (projectList) {

        const search = byId("projectSearch");
        const category = byId("categoryFilter");
        const location = byId("locationFilter");
        const status = byId("statusFilter");

        const count = byId("projectCount");
        const empty = byId("emptyState");

        function renderProjects() {

            const searchTerm = search.value.trim().toLowerCase();

            const selectedCategory = category.value;
            const selectedLocation = location.value.toLowerCase();
            const selectedStatus = status.value;

            const filtered = projects.filter(project => {

                const searchableText = [
                    project.title,
                    project.description,
                    project.category,
                    project.location,
                    ...(project.skills || [])
                ].join(" ").toLowerCase();

                return (
                    searchableText.includes(searchTerm) &&
                    (!selectedCategory ||
                        project.category === selectedCategory) &&
                    (!selectedLocation ||
                        project.location.toLowerCase().includes(selectedLocation)) &&
                    (!selectedStatus ||
                        project.status === selectedStatus)
                );
            });

            projectList.innerHTML = filtered.map(project => `

                <article class="bh-project-card">

                    <div class="bh-card-top">
                        <span class="bh-category">
                            ${escapeHTML(project.category)}
                        </span>

                        <span class="bh-status">
                            ${escapeHTML(project.status)}
                        </span>
                    </div>

                    <h3>${escapeHTML(project.title)}</h3>

                    <p class="bh-card-description">
                        ${escapeHTML(project.description)}
                    </p>

                    <div class="bh-project-meta">

                        <span>
                            Location:
                            ${escapeHTML(project.location)}
                        </span>

                        <span>
                            Budget:
                            ${escapeHTML(formatBudget(project))}
                        </span>

                        <span>
                            Duration:
                            ${escapeHTML(project.duration)}
                        </span>

                    </div>

                    <a
                        href="project-detail.html?id=${encodeURIComponent(project.id)}"
                        class="button button-primary">
                        VIEW PROJECT
                    </a>

                </article>

            `).join("");

            count.textContent =
                filtered.length + (filtered.length === 1
                    ? " project"
                    : " projects");

            empty.hidden = filtered.length !== 0;
        }


        [search, category, location, status].forEach(control => {

            control.addEventListener("input", renderProjects);
            control.addEventListener("change", renderProjects);

        });


        byId("clearFilters").addEventListener("click", function () {

            search.value = "";
            category.value = "";
            location.value = "";
            status.value = "";

            renderProjects();

        });


        renderProjects();
    }


    // =====================================
    // B.4 — PROJECT DETAIL
    // =====================================

    const detailContainer = byId("projectDetail");

    if (detailContainer) {

        const parameters = new URLSearchParams(window.location.search);

        const projectId = parameters.get("id");

        const project = projects.find(item => item.id === projectId);

        if (!project) {

            detailContainer.innerHTML = `
                <div class="bh-empty-state">
                    <h2>Project Not Found</h2>
                    <p>
                        The requested project could not be found
                        in the placeholder project collection.
                    </p>
                    <a href="projects.html" class="button button-primary">
                        BACK TO PROJECTS
                    </a>
                </div>
            `;

        } else {

            document.title = project.title + " | BuilderHub";

            detailContainer.innerHTML = `

                <article class="bh-detail-card">

                    <div class="bh-detail-heading">

                        <span class="bh-category">
                            ${escapeHTML(project.category)}
                        </span>

                        <span class="bh-status">
                            ${escapeHTML(project.status)}
                        </span>

                        <h1>${escapeHTML(project.title)}</h1>

                        <p>${escapeHTML(project.location)}</p>

                    </div>


                    <div class="bh-detail-grid">

                        <div class="bh-detail-main">

                            <section>
                                <h2>Project Description</h2>
                                <p>
                                    ${escapeHTML(project.description)}
                                </p>
                            </section>

                            <section>
                                <h2>Required Skills</h2>

                                <ul class="bh-skill-list">
                                    ${(project.skills || []).map(skill =>
                                        `<li>${escapeHTML(skill)}</li>`
                                    ).join("")}
                                </ul>
                            </section>

                            <section>
                                <h2>Additional Requirements</h2>
                                <p>
                                    ${escapeHTML(project.requirements)}
                                </p>
                            </section>

                        </div>


                        <aside class="bh-detail-sidebar">

                            <h2>Project Information</h2>

                            <div class="bh-info-row">
                                <span>Project ID</span>
                                <strong>${escapeHTML(project.id)}</strong>
                            </div>

                            <div class="bh-info-row">
                                <span>Project Type</span>
                                <strong>${escapeHTML(project.projectType)}</strong>
                            </div>

                            <div class="bh-info-row">
                                <span>Budget</span>
                                <strong>${escapeHTML(formatBudget(project))}</strong>
                            </div>

                            <div class="bh-info-row">
                                <span>Duration</span>
                                <strong>${escapeHTML(project.duration)}</strong>
                            </div>

                            <div class="bh-info-row">
                                <span>Expected Start</span>
                                <strong>${escapeHTML(project.startDate)}</strong>
                            </div>

                            <div class="bh-info-row">
                                <span>Status</span>
                                <strong>${escapeHTML(project.status)}</strong>
                            </div>

                            <div class="bh-demo-notice">
                                <strong>Sample Contact</strong>
                                <p>
                                    ${escapeHTML(project.contactName)}
                                </p>
                                <p>
                                    Placeholder contact information.
                                </p>
                            </div>

                        </aside>

                    </div>

                </article>

            `;
        }
    }


    // =====================================
    // B.2 — FOUR-STEP PROJECT CREATION
    // =====================================

    const createForm = byId("projectCreateForm");

    if (createForm) {

        let currentStep = 1;

        const totalSteps = 4;

        const formMessage = byId("formMessage");
        const previousButton = byId("previousStep");
        const nextButton = byId("nextStep");
        const submitButton = byId("submitProject");

        const successPanel = byId("submissionSuccess");

        const today = new Date();
        const localDate = new Date(
            today.getTime() - today.getTimezoneOffset() * 60000
        ).toISOString().split("T")[0];

        byId("projectStartDate").min = localDate;


        function getFields(step) {

            const section = createForm.querySelector(
                `[data-step="${step}"]`
            );

            return Array.from(
                section.querySelectorAll("input, select, textarea")
            ).filter(field => field.type !== "checkbox");
        }


        function validateStep(step) {

            const fields = getFields(step);

            formMessage.textContent = "";

            for (const field of fields) {

                if (!field.checkValidity()) {

                    field.reportValidity();

                    formMessage.textContent =
                        "Please complete all required fields correctly.";

                    return false;
                }
            }

            if (step === 2) {

                const startDate = byId("projectStartDate").value;

                if (startDate < localDate) {

                    formMessage.textContent =
                        "The project start date cannot be in the past.";

                    byId("projectStartDate").reportValidity();

                    return false;
                }
            }

            if (step === 3) {

                const budget = Number(byId("projectBudget").value);

                if (!Number.isFinite(budget) || budget <= 0) {

                    formMessage.textContent =
                        "Please enter a valid positive project budget.";

                    byId("projectBudget").focus();

                    return false;
                }
            }

            return true;
        }


        function collectFormData() {

            const formData = new FormData(createForm);

            return {

                title: formData.get("title").trim(),

                category: formData.get("category"),

                projectType: formData.get("projectType"),

                description: formData.get("description").trim(),

                location: formData.get("location").trim(),

                startDate: formData.get("startDate"),

                duration: formData.get("duration"),

                budget: Number(formData.get("budget")),

                currency: "USD",

                skills: formData.get("skills")
                    .split(",")
                    .map(skill => skill.trim())
                    .filter(Boolean),

                requirements:
                    formData.get("requirements").trim(),

                contactName:
                    formData.get("contactName").trim(),

                contactEmail:
                    formData.get("contactEmail").trim(),

                status: "Open",

                createdAt: new Date().toISOString().split("T")[0]

            };
        }


        function renderReview() {

            const data = collectFormData();

            const review = byId("projectReview");

            const entries = [
                ["Project title", data.title],
                ["Category", data.category],
                ["Project type", data.projectType],
                ["Description", data.description],
                ["Location", data.location],
                ["Start date", data.startDate],
                ["Duration", data.duration],
                ["Budget", formatBudget(data)],
                ["Required skills", data.skills.join(", ")],
                ["Requirements", data.requirements],
                ["Contact name", data.contactName],
                ["Contact email", data.contactEmail]
            ];

            review.innerHTML = entries.map(([label, value]) => `

                <div class="bh-review-row">

                    <strong>${escapeHTML(label)}</strong>

                    <p>${escapeHTML(value)}</p>

                </div>

            `).join("");
        }


        function showStep(step) {

            currentStep = step;

            createForm.querySelectorAll(".bh-form-step")
                .forEach(section => {

                    section.classList.toggle(
                        "active",
                        Number(section.dataset.step) === step
                    );
                });


            createForm.querySelectorAll("[data-step-indicator]")
                .forEach(indicator => {

                    const indicatorStep =
                        Number(indicator.dataset.stepIndicator);

                    indicator.classList.toggle(
                        "active",
                        indicatorStep === step
                    );

                    indicator.classList.toggle(
                        "completed",
                        indicatorStep < step
                    );
                });


            previousButton.hidden = step === 1;

            nextButton.hidden = step === totalSteps;

            submitButton.hidden = step !== totalSteps;

            byId("stepCount").textContent =
                `Step ${step} of ${totalSteps}`;

            formMessage.textContent = "";

            if (step === 4) {
                renderReview();
            }

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }


        nextButton.addEventListener("click", function () {

            if (!validateStep(currentStep)) {
                return;
            }

            if (currentStep < totalSteps) {
                showStep(currentStep + 1);
            }

        });


        previousButton.addEventListener("click", function () {

            if (currentStep > 1) {
                showStep(currentStep - 1);
            }

        });


        createForm.addEventListener("submit", function (event) {

            event.preventDefault();

            if (currentStep !== totalSteps) {
                return;
            }

            const confirmation = byId("termsConfirmation");

            if (!confirmation.checked) {

                formMessage.textContent =
                    "Please confirm the submission terms.";

                confirmation.focus();

                return;
            }

            if (!createForm.checkValidity()) {

                formMessage.textContent =
                    "Please review the required project information.";

                return;
            }


            const newProject = collectFormData();

            newProject.id =
                "BH-DEMO-" + Date.now().toString().slice(-8);


            // DEMONSTRATION ONLY:
            // Keep this record in memory for the current page.
            // No backend, database or external publishing.

            projects.push(newProject);

            createForm.hidden = true;

            byId("stepIndicator").hidden = true;

            successPanel.hidden = false;

            byId("successMessage").textContent =
                "Your demonstration project " +
                newProject.id +
                " has been prepared successfully. " +
                "It has not been published to a live platform.";

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        });


        showStep(1);
    }

});

