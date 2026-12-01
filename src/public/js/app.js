let activeProjectId = null;
let activeProjectName = "";

const projectSelect = document.getElementById("active-project-select");

const phasesContainer = document.getElementById("phases-container");
const phaseDetail = document.getElementById("phase-detail");
const napsContainer = document.getElementById("naps-container");

const materialsSection = document.getElementById("materials-section");
const materialsContainer = document.getElementById("materials-container");

const phasesSection = document.querySelector(".phases-section");
const dashboardCards = document.querySelector(".dashboard-cards");

const navLinks = document.querySelectorAll(".nav-link");
const pageTitle = document.querySelector(".topbar h1");

const completionModal = document.getElementById("completion-modal");
const completionDetails = document.getElementById("completion-details");
const closeModalButton = document.getElementById("close-modal");

const openingModal = document.getElementById("opening-modal");
const openingModalForm = document.getElementById("opening-modal-form");
const openingModalTitle = document.getElementById("opening-modal-title");
const openingModalSubtitle = document.getElementById("opening-modal-subtitle");
const openingModalError = document.getElementById("opening-modal-error");
const openingDateInput = document.getElementById("opening-date-input");
const openingPowerInput = document.getElementById("opening-power-input");
const saveOpeningModalButton = document.getElementById("save-opening-modal");
let openingModalContext = null;

const tendidosSection = document.getElementById("tendidos-section");
const constructionPhaseSelect = document.getElementById(
  "construction-phase-select",
);

const fiberRunsContainer = document.getElementById("fiber-runs-container");
const napDistributionContainer = document.getElementById(
  "nap-distribution-container",
);

constructionPhaseSelect.addEventListener("change", () => {
  const phaseId = constructionPhaseSelect.value;
  const selectedOption = constructionPhaseSelect.selectedOptions[0];
  const phaseNumber = Number(selectedOption?.dataset.number);

  fiberRunsContainer.innerHTML = "";
  napDistributionContainer.innerHTML = "";

  if (!phaseId) return;

  if (phaseNumber >= 4 && phaseNumber <= 6) {
    loadNapDistribution(phaseId);
  } else {
    loadFiberRuns(phaseId);
  }
});


function showNapSendToast(success) {
  const existingToast = document.getElementById("nap-send-toast");
  if (existingToast) existingToast.remove();

  const toast = document.createElement("div");
  toast.id = "nap-send-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");

  Object.assign(toast.style, {
    position: "fixed",
    top: "24px",
    right: "24px",
    zIndex: "99999",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    maxWidth: "calc(100vw - 32px)",
    padding: "14px 20px",
    borderRadius: "12px",
    color: "#ffffff",
    background: success ? "#198754" : "#dc3545",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
    fontSize: "15px",
    fontWeight: "600",
    opacity: "0",
    transform: "translateY(-8px)",
    transition: "opacity 180ms ease, transform 180ms ease"
  });

  const icon = document.createElement("span");
  icon.textContent = success ? "✓" : "✕";
  icon.setAttribute("aria-hidden", "true");
  Object.assign(icon.style, { fontSize: "20px", lineHeight: "1" });

  const message = document.createElement("span");
  message.textContent = success ? "Envío exitoso" : "Envío no exitoso";

  toast.append(icon, message);
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  });

  window.setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-8px)";
    window.setTimeout(() => toast.remove(), 220);
  }, 3500);
}


function navigateTo(section) {
  const redGeneralSection = document.getElementById("red-general-section");
  if (redGeneralSection) redGeneralSection.hidden = section !== "red-general";
  if (!openingModal.hidden) closeOpeningModal();
  tendidosSection.hidden = section !== "tendidos";
  console.log("Navegando a:", section);
  // Ocultar el detalle de una fase
  phaseDetail.hidden = true;

  // Mostrar u ocultar las secciones principales
  dashboardCards.hidden = section !== "dashboard";
  phasesSection.hidden = section !== "phases";
  materialsSection.hidden = section !== "materials";
  tendidosSection.hidden = section !== "tendidos";
  document.getElementById("progress-section").hidden = true;
  if (section === "progress") {
    document.getElementById("progress-section").hidden = false;
  }

  // Actualizar el título
  const titles = {
    dashboard: "Panel principal",
    phases: "Registro de NAP",
    progress: "Avance general del proyecto",
    materials: "Inventario de materiales",
    tendidos: "Construcción de tendidos",
    "red-general": "Red General",
  };

  pageTitle.textContent = titles[section];

  // Actualizar el enlace activo
  navLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.section === section);
  });
}

navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();

    const section = link.dataset.section;

    if (
      section === "dashboard" ||
      section === "phases" ||
      section === "progress" ||
      section === "materials" ||
      section === "tendidos" ||
      section === "red-general"
    ) {
      navigateTo(section);

      if (section === "materials") {
        loadMaterials();
      }
      if (section === "tendidos") {
        loadConstructionPhases();
      }
      if (section === "red-general") {
        loadRedGeneralNaps();
        loadRedGeneralInventory();
      }
    }
  });
});

function showCompletionModal(data, reminder) {
  completionDetails.innerHTML = `
        <p><strong>Fase:</strong> ${data.phase}</p>
        <p><strong>NAP:</strong> ${data.nap}</p>
        <p><strong>Metraje:</strong> ${data.meters} m</p>
        <p><strong>Estado:</strong> ${data.status}</p>

        <hr>

        <h3>Materiales consumidos</h3>
        <p>${
          data.materials.length === 0
            ? "Todavía no hay materiales registrados."
            : "Materiales registrados correctamente."
        }</p>

        <p>${reminder}</p>
    `;

  completionModal.hidden = false;
}

function escapeMaterialHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatMaterialQuantity(quantity) {
  if (quantity === null || quantity === undefined) {
    return "Sin captura";
  }

  return Number(quantity).toLocaleString("es-MX", {
    maximumFractionDigits: 2
  });
}


// Cargar las seis fases constructivas para el inventario.
async function loadMaterials() {
  const phaseSelect = document.getElementById("materials-phase-select");
  const detailContainer = document.getElementById("phase-materials-container");

  try {
    phaseSelect.innerHTML = '<option value="">Cargando fases...</option>';

    document.getElementById("materials-count").textContent = "0";
    document.getElementById("materials-naps").textContent = "0";

    document.getElementById("materials-locations-label").textContent =
      "Tendidos contemplados";

    detailContainer.innerHTML = `
      <div class="card">
        <p>Selecciona una fase para consultar sus materiales.</p>
      </div>
    `;

    materialsContainer.innerHTML = `
      <p>Selecciona una fase para consultar el concentrado.</p>
    `;

    const response = await fetch(
      `/api/construction-phases?project_id=${activeProjectId}`
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error("No se pudieron cargar las fases constructivas.");
    }

    const phases = result.data || [];

    phaseSelect.innerHTML = `
      <option value="">Selecciona una fase</option>
      ${phases.map((phase) => {
        const label = phase.number <= 3
          ? `Fase ${phase.number} (${phase.completed_runs}/${phase.total_runs} tendidos)`
          : `Fase ${phase.number} (Distribución NAP)`;

        return `
          <option value="${phase.id}">
            ${escapeMaterialHTML(label)}
          </option>
        `;
      }).join("")}
    `;

    if (phases.length === 0) {
      detailContainer.innerHTML = `
        <div class="card">
          <p>Este proyecto todavía no tiene fases constructivas.</p>
        </div>
      `;
    }

  } catch (error) {
    console.error("Error al cargar fases del inventario:", error);

    phaseSelect.innerHTML = `
      <option value="">No fue posible cargar las fases</option>
    `;

    detailContainer.innerHTML = `
      <div class="card">
        <p>No fue posible cargar las fases constructivas.</p>
      </div>
    `;

    materialsContainer.innerHTML = `
      <p>No fue posible cargar el inventario.</p>
    `;
  }
}


// Consultar y mostrar el inventario de una fase seleccionada.
async function loadPhaseMaterials(phaseId) {
  const detailContainer = document.getElementById("phase-materials-container");
  const locationsLabel = document.getElementById("materials-locations-label");

  detailContainer.innerHTML = `
    <div class="card">
      <p>Consultando materiales de la fase...</p>
    </div>
  `;

  materialsContainer.innerHTML = "<p>Calculando concentrado...</p>";

  try {
    const response = await fetch(
      `/api/construction-phases/${phaseId}/material-inventory`
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error("No se pudieron consultar los materiales de la fase.");
    }

    const isFiberRunPhase = result.phase_type === "FIBER_RUNS";

    document.getElementById("materials-count").textContent =
      result.summary.material_types;

    document.getElementById("materials-naps").textContent =
      result.summary.locations_count;

    locationsLabel.textContent = isFiberRunPhase
      ? "Tendidos contemplados"
      : "NAP contempladas";

    // Concentrado de materiales de la fase.
    if (!result.materials || result.materials.length === 0) {
      materialsContainer.innerHTML = `
        <p>Esta fase todavía no tiene cantidades de materiales registradas.</p>
      `;
    } else {
      materialsContainer.innerHTML = `
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Cantidad total</th>
                <th>Unidad</th>
              </tr>
            </thead>

            <tbody>
              ${result.materials.map((material) => `
                <tr>
                  <td>${escapeMaterialHTML(material.name)}</td>
                  <td>
                    ${formatMaterialQuantity(material.actual_quantity)}
                  </td>
                  <td>${escapeMaterialHTML(material.unit)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    // Detalle individual de tendidos.
    if (isFiberRunPhase) {
      if (!result.data || result.data.length === 0) {
        detailContainer.innerHTML = `
          <div class="card">
            <p>Esta fase todavía no tiene tendidos registrados.</p>
          </div>
        `;
        return;
      }

      detailContainer.innerHTML = result.data.map((run) => `
        <article class="card">
          <h3>${escapeMaterialHTML(run.name)}</h3>

          <p>
            <strong>Estado:</strong>
            ${escapeMaterialHTML(run.status)}
          </p>

          <p>
            <strong>Hilos:</strong>
            ${formatMaterialQuantity(run.strand_count)}
          </p>

          ${
            run.materials.length === 0
              ? "<p>Este tendido todavía no tiene materiales registrados.</p>"
              : `
                <div class="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th>Cantidad real</th>
                        <th>Unidad</th>
                      </tr>
                    </thead>

                    <tbody>
                      ${run.materials.map((material) => `
                        <tr>
                          <td>${escapeMaterialHTML(material.name)}</td>
                          <td>
                            ${formatMaterialQuantity(material.actual_quantity)}
                          </td>
                          <td>${escapeMaterialHTML(material.unit)}</td>
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>
              `
          }
        </article>
      `).join("");

      return;
    }

    // Detalle de distribución por grupo y NAP.
    if (!result.data || result.data.length === 0) {
      detailContainer.innerHTML = `
        <div class="card">
          <p>Esta fase todavía no tiene grupos de distribución registrados.</p>
        </div>
      `;
      return;
    }

    detailContainer.innerHTML = result.data.map((group) => `
      <article class="card">
        <h3>
          ${escapeMaterialHTML(group.display_code || group.name)}
        </h3>

        ${
          !group.naps || group.naps.length === 0
            ? "<p>Este grupo todavía no tiene NAP registradas.</p>"
            : group.naps.map((nap) => `
              <div class="card">
                <h4>NAP ${formatMaterialQuantity(nap.number)}</h4>

                <p>
                  <strong>Metros:</strong>
                  ${formatMaterialQuantity(nap.meters)}
                </p>

                <p>
                  <strong>Estado:</strong>
                  ${escapeMaterialHTML(nap.construction_status || "Sin estado")}
                </p>

                ${
                  nap.materials.length === 0
                    ? "<p>Esta NAP todavía no tiene materiales registrados.</p>"
                    : `
                      <div class="table-responsive">
                        <table>
                          <thead>
                            <tr>
                              <th>Material</th>
                              <th>Cantidad real</th>
                              <th>Unidad</th>
                            </tr>
                          </thead>

                          <tbody>
                            ${nap.materials.map((material) => `
                              <tr>
                                <td>${escapeMaterialHTML(material.name)}</td>
                                <td>
                                  ${formatMaterialQuantity(material.actual_quantity)}
                                </td>
                                <td>${escapeMaterialHTML(material.unit)}</td>
                              </tr>
                            `).join("")}
                          </tbody>
                        </table>
                      </div>
                    `
                }
              </div>
            `).join("")
        }
      </article>
    `).join("");

  } catch (error) {
    console.error("Error al cargar materiales por fase:", error);

    detailContainer.innerHTML = `
      <div class="card">
        <p>No fue posible cargar los materiales de esta fase.</p>
      </div>
    `;

    materialsContainer.innerHTML = `
      <p>No fue posible cargar el concentrado de materiales.</p>
    `;
  }
}


// Cambiar el inventario cuando se selecciona otra fase.
const materialsPhaseSelect = document.getElementById("materials-phase-select");

materialsPhaseSelect.addEventListener("change", () => {
  const phaseId = materialsPhaseSelect.value;

  if (!phaseId) {
    document.getElementById("materials-count").textContent = "0";
    document.getElementById("materials-naps").textContent = "0";

    document.getElementById("materials-locations-label").textContent =
      "Tendidos contemplados";

    document.getElementById("phase-materials-container").innerHTML = `
      <div class="card">
        <p>Selecciona una fase para consultar sus materiales.</p>
      </div>
    `;

    materialsContainer.innerHTML = `
      <p>Selecciona una fase para consultar el concentrado.</p>
    `;

    return;
  }

  loadPhaseMaterials(phaseId);
});

// Consultar fases desde SQLite
async function loadPhases() {
  try {
    const response = await fetch(`/api/phases?project_id=${activeProjectId}`);
    const result = await response.json();

    console.log("Respuesta de fases:", response.status, result);

    if (!result.success) {
      throw new Error("No se pudieron cargar las fases");
    }

    const phases = result.data;

    document.getElementById("active-project-name").textContent = activeProjectName;
    document.getElementById("dashboard-nap-total").textContent = phases.reduce(
      (total, phase) => total + phase.naps.length, 0
    );

    renderPhases(phases);
    renderProgress(phases);
    await loadConstructionProgress();

    const dashboardConstructionPhases =
      await loadDashboardConstructionProgress();

    document.getElementById("dashboard-phase-total").textContent =
      dashboardConstructionPhases.length;

    renderDashboardProgress(dashboardConstructionPhases);

    const totalMeters = phases.reduce((total, phase) => {
      return (
        total +
        phase.naps.reduce((sum, nap) => {
          return sum + (nap.meters ?? 0);
        }, 0)
      );
    }, 0);

    const allNaps = phases.flatMap((phase) => phase.naps);

    const completedNaps = allNaps.filter(
      (nap) => nap.construction_status === "TERMINADA",
    );

    const completedMeters = completedNaps.reduce(
      (total, nap) => total + (nap.meters ?? 0),
      0,
    );

    const completedPhases = dashboardConstructionPhases.filter(
      (phase) => phase.completed > 0
    ).length;

    document.getElementById("total-meters").textContent =
      `${totalMeters.toLocaleString("es-MX")} m`;

    document.getElementById("completed-meters").textContent =
      `${completedMeters.toLocaleString("es-MX")} m`;

    document.getElementById("completed-naps").textContent =
      `${completedNaps.length} / ${allNaps.length}`;

    document.getElementById("completed-phases").textContent =
      `${completedPhases} / ${dashboardConstructionPhases.length}`;

    return phases;
  } catch (error) {
    console.error("Error cargando fases:", error);
    console.error("Detalle del error:", error.message);
    phasesContainer.textContent = "No se pudieron cargar las fases.";
    alert(error.stack);
    return null;
  }
}

function renderPhases(phases) {
  phasesContainer.innerHTML = "";

  phases.forEach((phase) => {
    const card = document.createElement("article");
    card.classList.add("phase-card");

    const totalNaps = phase.naps.length;

    const completedNaps = phase.naps.filter(
      (nap) => nap.construction_status === "TERMINADA",
    ).length;

    const pendingNaps = totalNaps - completedNaps;

    const napsWithMeters = phase.naps.filter(
      (nap) => nap.meters !== null && nap.meters !== undefined,
    );

    const phaseMeters = napsWithMeters.reduce(
      (sum, nap) => sum + nap.meters,
      0,
    );

    const completedMeters = napsWithMeters.reduce(
      (sum, nap) =>
        sum + (nap.construction_status === "TERMINADA" ? nap.meters : 0),
      0,
    );

    const availableSlots = 8 - totalNaps;

    const percentage =
      totalNaps === 0 ? 0 : Math.round((completedNaps / totalNaps) * 100);

    card.innerHTML = `
      <h3>${phase.display_code || phase.name}</h3>
      <p>${phase.status}</p>

      <div class="phase-metrics">
        <div>
          <span>NAP terminadas</span>
          <strong>${completedNaps} / ${totalNaps}</strong>
        </div>

        <div>
          <span>Metros construidos</span>
          <strong>${completedMeters.toLocaleString("es-MX")} m</strong>
        </div>
      </div>

      <div class="phase-nap-info">
        <span>${completedNaps} terminadas</span>
        <span>${pendingNaps} en proceso</span>
        <span>${availableSlots} espacios disponibles</span>
      </div>

      <div class="progress-bar">
        <div class="phase-progress-fill"
             style="width: ${percentage}%">
        </div>
      </div>

      <strong>${percentage}% de avance</strong>
    `;

    card.addEventListener("click", () => {
      showPhase(phase);
    });

    phasesContainer.appendChild(card);
  });
}


function renderProgress(phases) {
  const progressContainer = document.getElementById("progress-container");

  progressContainer.innerHTML = "";

  // Mantener el resumen global
  const allNaps = phases.flatMap((phase) => phase.naps);

  const completedNaps = allNaps.filter(
    (nap) => nap.construction_status === "TERMINADA",
  );

  const totalMeters = allNaps.reduce(
    (total, nap) => total + (nap.meters ?? 0),
    0,
  );

  const completedMeters = completedNaps.reduce(
    (total, nap) => total + (nap.meters ?? 0),
    0,
  );

  const globalPercentage =
    allNaps.length === 0
      ? 0
      : Math.round((completedNaps.length / allNaps.length) * 100);

  document.getElementById("global-percentage").textContent =
    `${globalPercentage}%`;

  document.getElementById("global-naps").textContent =
    `${completedNaps.length} / ${allNaps.length}`;

  document.getElementById("global-meters").textContent =
    `${completedMeters.toLocaleString("es-MX")} / ${totalMeters.toLocaleString("es-MX")} m`;

  // Organización de grupos por fase de construcción
  // La distribución especial de grupos se conserva exclusivamente para UACH.
  // Los demás proyectos muestran sus fases sin imponerles la nomenclatura 1NXX.
  const constructionGroups = activeProjectName === "UACH"
    ? [
        { number: 4, name: "Fase 04", groups: ["1N01", "1N02", "1N03"] },
        { number: 5, name: "Fase 05", groups: ["1N09", "1N04", "1N08"] },
        { number: 6, name: "Fase 06", groups: ["1N05", "1N06", "1N07"] },
      ]
    : [{
        number: null,
        name: "Fases del proyecto",
        groups: phases.map((phase) => phase.display_code || phase.name),
      }];

  constructionGroups.forEach((constructionGroup) => {
    const section = document.createElement("section");
    section.className = "progress-group-section";

    section.innerHTML = `
      <div class="progress-group-section-header">
        <h3>${constructionGroup.name}</h3>
        <span>Grupos de NAP</span>
      </div>
    `;

    const grid = document.createElement("div");
    grid.className = "progress-group-grid";

    constructionGroup.groups.forEach((groupCode) => {
      const phase = phases.find(
        (item) => item.display_code === groupCode,
      );

      if (!phase) {
        console.warn(`No se encontró el grupo ${groupCode}`);
        return;
      }

      const phaseCompletedNaps = phase.naps.filter(
        (nap) => nap.construction_status === "TERMINADA",
      );

      const percentage =
        phase.naps.length === 0
          ? 0
          : Math.round(
              (phaseCompletedNaps.length / phase.naps.length) * 100,
            );

      const phaseTotalMeters = phase.naps.reduce(
        (total, nap) => total + (nap.meters ?? 0),
        0,
      );

      const phaseCompletedMeters = phaseCompletedNaps.reduce(
        (total, nap) => total + (nap.meters ?? 0),
        0,
      );

      const card = document.createElement("article");
      card.className = "progress-card";

      card.innerHTML = `
        <div class="progress-phase-header">
          <h3>${phase.display_code}</h3>
          <span class="progress-phase-percentage">${percentage}%</span>
        </div>

        <div class="progress-phase-summary">
          <span>NAP terminadas</span>
          <strong>${phaseCompletedNaps.length} / ${phase.naps.length}</strong>
        </div>

        <div class="progress-bar">
          <div
            class="phase-progress-fill"
            style="width: ${percentage}%"
          ></div>
        </div>

        <div class="progress-phase-footer">
          <div>
            <span>Metros construidos</span>
            <strong>${phaseCompletedMeters.toLocaleString("es-MX")} m</strong>
          </div>

          <div>
            <span>Metraje planeado</span>
            <strong>${phaseTotalMeters.toLocaleString("es-MX")} m</strong>
          </div>
        </div>
      `;

      grid.appendChild(card);
    });

    section.appendChild(grid);
    progressContainer.appendChild(section);
  });
}



// Consultar y mostrar el avance de las seis fases de construcción
async function loadConstructionProgress() {
  const container = document.getElementById(
    "construction-phase-progress-container"
  );

  try {
    const response = await fetch(
      `/api/construction-phases?project_id=${activeProjectId}`
    );

    const result = await response.json();

    if (!result.success) {
      throw new Error("No se pudieron cargar las fases de construcción.");
    }

    const constructionPhases = result.data;

    const progressData = await Promise.all(
      constructionPhases.map(async (phase) => {
        // Fases 1, 2 y 3: avance por tendidos
        if (phase.number <= 3) {
          const total = Number(phase.total_runs) || 0;
          const completed = Number(phase.completed_runs) || 0;

          return {
            ...phase,
            type: "tendidos",
            total,
            completed
          };
        }

        // Fases 4, 5 y 6: avance por NAP terminadas
        const napsResponse = await fetch(
          `/api/construction-phases/${phase.id}/naps`
        );

        const napsResult = await napsResponse.json();

        if (!napsResult.success) {
          throw new Error(`No se pudo consultar la fase ${phase.number}.`);
        }

        const allNaps = napsResult.data.flatMap(
          (group) => group.naps
        );

        const completed = allNaps.filter(
          (nap) => nap.construction_status === "TERMINADA"
        ).length;

        return {
          ...phase,
          type: "naps",
          total: allNaps.length,
          completed
        };
      })
    );

    container.innerHTML = "";

    progressData.forEach((phase) => {
      const percentage =
        phase.total === 0
          ? 0
          : Math.round((phase.completed / phase.total) * 100);

      const label =
        phase.type === "tendidos"
          ? "Tendidos completados"
          : "NAP terminadas";

      const card = document.createElement("article");
      card.className = "progress-card";

      card.innerHTML = `
        <div class="progress-phase-header">
          <h3>Fase ${String(phase.number).padStart(2, "0")}</h3>
          <span class="progress-phase-percentage">${percentage}%</span>
        </div>

        <div class="progress-phase-summary">
          <span>${label}</span>
          <strong>${phase.completed} / ${phase.total}</strong>
        </div>

        <div class="progress-bar">
          <div
            class="phase-progress-fill"
            style="width: ${percentage}%"
          ></div>
        </div>
      `;

      container.appendChild(card);
    });

  } catch (error) {
    console.error("Error al cargar avance de construcción:", error);

    container.innerHTML = `
      <div class="card">
        <p>No fue posible cargar el avance de las fases de construcción.</p>
      </div>
    `;
  }
}

// Mostrar el detalle de un grupo de NAP.
function showPhase(phase) {
  phasesSection.hidden = true;
  dashboardCards.hidden = true;
  phaseDetail.hidden = false;

  const groupCode = phase.display_code || phase.name;
  document.getElementById("detail-title").textContent = `Grupo ${groupCode}`;
  document.getElementById("detail-status").textContent = phase.status || "";

  const phaseMeters = phase.naps.reduce((sum, nap) => {
    if (nap.meters === null || nap.meters === undefined) return sum;
    return sum + nap.meters;
  }, 0);

  document.getElementById("detail-meters").textContent =
    `${phaseMeters.toLocaleString("es-MX")} m`;

  napsContainer.innerHTML = "";

  for (let number = 1; number <= 8; number++) {
    const napData = phase.naps.find((nap) => nap.number === number);

    if (!napData) {
      const emptyNap = document.createElement("article");
      emptyNap.classList.add("nap-row", "nap-empty");
      emptyNap.innerHTML = `
        <strong>NAP ${String(number).padStart(2, "0")}</strong>
        <span>Espacio disponible</span>
      `;
      napsContainer.appendChild(emptyNap);
      continue;
    }

    const nap = document.createElement("article");
    nap.classList.add("nap-row");

    const meterText = napData.meters === null || napData.meters === undefined
      ? "Metraje pendiente"
      : `${napData.meters.toLocaleString("es-MX")} m`;

    const isOpened = Boolean(napData.opening_date);
    const constructionLabels = {
      EN_PROCESO: "En proceso",
      TERMINADA: "Terminada",
    };
    const constructionText =
      constructionLabels[napData.construction_status] ?? "Sin definir";
    const installationText = napData.status === "COMPLETED"
      ? "Instalación completada"
      : "Instalación pendiente";

    nap.innerHTML = `
      <strong>NAP ${String(napData.number).padStart(2, "0")}</strong>
      <span>${meterText}</span>
      <div class="nap-status-info">
        <span class="construction-status">Construcción: ${constructionText}</span>
        <span>${installationText}</span>
      </div>
      <div class="opening-info">
        ${isOpened
          ? `
            <div class="opening-recorded">
              <span>Fecha de apertura: <strong>${napData.opening_date}</strong></span>
              <span>Potencia inicial: <strong>${napData.opening_power} dBm</strong></span>
            </div>
          `
          : `
            <button type="button" class="complete-button opening-modal-trigger">
              Registrar apertura
            </button>
          `}
      </div>
    `;

    const openingTrigger = nap.querySelector(".opening-modal-trigger");
    if (openingTrigger) {
      openingTrigger.addEventListener("click", () => {
        openOpeningModal(phase, napData);
      });
    }

    napsContainer.appendChild(nap);
  }

  updateProgress(phase);
}

function getTodayLocalDate() {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

function openOpeningModal(phase, napData) {
  openingModalContext = { phaseId: phase.id, napNumber: napData.number };
  const groupCode = phase.display_code || phase.name;
  openingModalTitle.textContent = "Registrar apertura";
  openingModalSubtitle.textContent = `${groupCode} · NAP ${String(napData.number).padStart(2, "0")}`;
  openingDateInput.value = getTodayLocalDate();
  openingDateInput.max = getTodayLocalDate();
  openingPowerInput.value = "";
  openingModalError.hidden = true;
  openingModalError.textContent = "";
  saveOpeningModalButton.disabled = false;
  saveOpeningModalButton.textContent = "Registrar apertura";
  openingModal.hidden = false;
  openingModal.setAttribute("aria-hidden", "false");
  window.setTimeout(() => openingDateInput.focus(), 0);
}

function closeOpeningModal() {
  openingModal.hidden = true;
  openingModal.setAttribute("aria-hidden", "true");
  openingModalContext = null;
  openingModalForm.reset();
  openingModalError.hidden = true;
}

for (const buttonId of ["close-opening-modal", "cancel-opening-modal"]) {
  document.getElementById(buttonId).addEventListener("click", closeOpeningModal);
}

openingModal.addEventListener("click", (event) => {
  if (event.target === openingModal) closeOpeningModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !openingModal.hidden) closeOpeningModal();
});

openingModalForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!openingModalContext) return;

  const openingDate = openingDateInput.value;
  const openingPower = Number(openingPowerInput.value);

  saveOpeningModalButton.disabled = true;
  saveOpeningModalButton.textContent = "Guardando...";
  openingModalError.hidden = true;

  try {
    const { phaseId, napNumber } = openingModalContext;
    const response = await fetch(
      `/api/phases/${phaseId}/naps/${napNumber}/opening`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opening_date: openingDate,
          opening_power: openingPower,
        }),
      },
    );

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "No se pudo registrar la apertura.");
    }

    closeOpeningModal();
    const updatedPhases = await loadPhases();
    const updatedPhase = updatedPhases?.find((item) => item.id === phaseId);
    if (updatedPhase) showPhase(updatedPhase);
  } catch (error) {
    console.error("Error al registrar apertura:", error);
    openingModalError.textContent = error.message;
    openingModalError.hidden = false;
    saveOpeningModalButton.disabled = false;
    saveOpeningModalButton.textContent = "Reintentar";
  }
});

// Calcular el avance
function updateProgress(phase) {
  const completed = phase.naps.filter(
    (nap) => nap.construction_status === "TERMINADA",
  ).length;

  const total = phase.naps.filter(
    (nap) => nap.meters !== null && nap.meters > 0,
  ).length;

  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

  document.getElementById("completed-count").textContent =
    `${completed} de ${total} NAP terminadas`;

  document.getElementById("progress-percentage").textContent = `${percentage}%`;

  document.getElementById("progress-fill").style.width = `${percentage}%`;
}

closeModalButton.addEventListener("click", () => {
  completionModal.hidden = true;
});

// Regresar al panel
document.getElementById("back-button").addEventListener("click", () => {
  phaseDetail.hidden = true;
  phasesSection.hidden = false;
  dashboardCards.hidden = false;
});

// Cargar proyectos disponibles y establecer el contexto de trabajo.
async function initializeProjects() {
  try {
    const response = await fetch("/api/projects");
    const result = await response.json();

    if (!response.ok || !result.success || !Array.isArray(result.data)) {
      throw new Error("No se pudieron cargar los proyectos disponibles.");
    }

    projectSelect.innerHTML = "";

    result.data.forEach((project) => {
      const option = document.createElement("option");
      option.value = project.id;
      option.textContent = project.name;
      projectSelect.appendChild(option);
    });

    if (result.data.length === 0) {
      projectSelect.innerHTML = '<option value="">No hay proyectos registrados</option>';
      throw new Error("No hay proyectos registrados en la base de datos.");
    }

    // UACH se conserva como selección inicial mientras sea un proyecto registrado.
    const initialProject = result.data.find((project) => project.name === "UACH") || result.data[0];
    projectSelect.value = String(initialProject.id);
    activeProjectId = Number(initialProject.id);
    activeProjectName = initialProject.name;
    setProjectNavigation(activeProjectName);

    if (activeProjectName === "Red General") {
      navigateTo("red-general");
      await loadRedGeneralNaps();
      await loadRedGeneralInventory();
    } else {
      await loadPhases();
    }
  } catch (error) {
    console.error("Error inicializando proyectos:", error);
    phasesContainer.textContent = error.message;
  }
}

projectSelect.addEventListener("change", async () => {
  const selected = projectSelect.selectedOptions[0];
  const nextProjectId = Number(projectSelect.value);

  if (!Number.isInteger(nextProjectId) || nextProjectId <= 0) return;

  activeProjectId = nextProjectId;
  activeProjectName = selected?.textContent || "";
  setProjectNavigation(activeProjectName);

  // Limpiar selecciones y contenido dependiente del proyecto anterior.
  constructionPhaseSelect.innerHTML = '<option value="">Selecciona una fase</option>';
  fiberRunsContainer.innerHTML = "";
  napDistributionContainer.innerHTML = "";
  document.getElementById("materials-phase-select").innerHTML = '<option value="">Selecciona una fase</option>';
  document.getElementById("phase-materials-container").innerHTML = "";

  if (activeProjectName === "Red General") {
    navigateTo("red-general");
    await loadRedGeneralNaps();
    await loadRedGeneralInventory();
    return;
  }
  navigateTo("dashboard");
  await loadPhases();

  const visibleSection = [...navLinks].find((link) => link.classList.contains("active"))?.dataset.section;
  if (visibleSection === "materials") await loadMaterials();
  if (visibleSection === "tendidos") await loadConstructionPhases();
  if (visibleSection === "red-general") { await loadRedGeneralNaps(); await loadRedGeneralInventory(); }
});

// Iniciar aplicación
initializeProjects();

async function loadConstructionPhases() {
  try {
    const response = await fetch(`/api/construction-phases?project_id=${activeProjectId}`);
    const result = await response.json();

    if (!result.success) {
      throw new Error("No se pudieron cargar las fases.");
    }

    constructionPhaseSelect.innerHTML =
      '<option value="">Selecciona una fase</option>';

    result.data.forEach((phase) => {
      const option = document.createElement("option");
      option.value = phase.id;
      option.dataset.number = phase.number;

      option.textContent =
        phase.number <= 3
          ? `Fase ${phase.number} (${phase.completed_runs}/${phase.total_runs} tendidos)`
          : `Fase ${phase.number} (Distribución NAP)`;

      constructionPhaseSelect.appendChild(option);
    });
  } catch (error) {
    console.error(error);
    alert(error.message);
  }
}

function normalizeFiberMaterialName(name) {
  return String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*\((?:m|pza|pieza)\)\s*$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function setupFiberRunAutomaticMaterials(card) {
  const inputs = [...card.querySelectorAll("[data-material-id]")];
  const normalized = (input) => normalizeFiberMaterialName(input.dataset.materialName);
  const findInputs = (aliases) => inputs.filter((input) => aliases.includes(normalized(input)));
  const findFirstInput = (aliases) => findInputs(aliases)[0] || null;
  const readNumber = (input) => {
    const value = input ? Number(input.value) : 0;
    return Number.isFinite(value) && value >= 0 ? value : 0;
  };

  const setCalculated = (targets, value) => {
    targets.forEach((input) => {
      input.readOnly = true;
      input.step = "1";
    });
    if (targets.length) targets[0].value = String(value);
    targets.slice(1).forEach((input) => { input.value = "0"; });
  };

  const usedPosts = findFirstInput([
    "postes usados",
    "postes utilizado",
    "postes utilizados",
    "posteria total",
    "posteria utilizada"
  ]);
  const strappedPosts = findFirstInput([
    "postes flejados",
    "postes que se flejo",
    "postes que se flejaron"
  ]);

  const flejeInputs = findInputs(["fleje", "fleje 5 8", "flejes 5 8"]);
  const hardwareInputs = findInputs(["herrajes tipo d", "herrajes d"]);
  const buckleInputs = findInputs(["hebillas 5 8", "hebillas"]);
  [...flejeInputs, ...hardwareInputs, ...buckleInputs]
    .forEach((input) => { input.readOnly = true; });

  const recalculate = () => {
    const strapped = readNumber(strappedPosts);
    setCalculated(flejeInputs, Number((strapped * 1.5).toFixed(2)));
    setCalculated(hardwareInputs, strapped * 2);
    setCalculated(buckleInputs, strapped);
  };

  [usedPosts, strappedPosts].filter(Boolean).forEach((input) => {
    input.addEventListener("input", recalculate);
    input.addEventListener("change", recalculate);
  });

  recalculate();
}
async function loadFiberRuns(phaseId) {
  try {
    const response = await fetch(`/api/construction-phases/${phaseId}/runs`);

    const result = await response.json();

    if (!result.success) {
      throw new Error("No se pudieron cargar los tendidos.");
    }

    fiberRunsContainer.innerHTML = "";

    [...result.data]
      .sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }))
      .forEach((run) => {
        const card = document.createElement("article");
        card.className = "card fiber-run-card";

        const n8nStatus =
          run.n8n_sending === 1
            ? "ENVIANDO"
            : run.n8n_status === "SENT"
              ? "ENVIADO"
              : run.n8n_status === "ERROR"
                ? "ERROR"
                : "PENDIENTE";

        card.innerHTML = `
  <div class="fiber-run-header">
    <div>
      <h3>${run.name}</h3>
      <span class="fiber-run-strands">
        ${run.strand_count} hilos
      </span>
    </div>

    <div class="fiber-run-status">
      <span class="distribution-badge ${
        run.status === "COMPLETADO" ? "completed" : "in-progress"
      }">
        ${run.status}
      </span>

      <span class="distribution-badge ${
        run.n8n_sending === 1
          ? "sending"
          : run.n8n_status === "SENT"
            ? "sent"
            : run.n8n_status === "ERROR"
              ? "error"
              : "pending"
      }">
        n8n: ${n8nStatus}
      </span>
    </div>
  </div>

  ${
    run.n8n_last_error
      ? `<p class="error-message">Error: ${run.n8n_last_error}</p>`
      : ""
  }

  <div class="run-materials">
    <h5>Materiales utilizados</h5>

    <div class="fiber-materials-grid">
      ${run.materials
        .map((material) => {
          const materialKey = normalizeFiberMaterialName(material.name);
          const isHiddenOperationalMaterial =
            materialKey === "splitter 1x2" ||
            materialKey === "tensor totalplay" ||
            materialKey === "tensor" ||
            materialKey === "tensores" ||
            materialKey === "tensores drop" ||
            materialKey === "tensor drop";

          const commonAttributes = `
            data-material-id="${material.id}"
            data-material-name="${material.name}"
            data-material-unit="${material.unit}"
            ${run.status === "COMPLETADO" ? "disabled" : ""}
          `;

          if (isHiddenOperationalMaterial) {
            return `
              <input
                type="hidden"
                value="${Number(material.actual_quantity) || 0}"
                ${commonAttributes}
              >
            `;
          }

          return `
            <label class="fiber-material">
              <span>${material.name.replace(/\s*\((?:m|pza|pieza)\)\s*$/i, "")}</span>
              <small>${material.unit}</small>
              <input
                type="number"
                min="0"
                step="${material.unit === "pza" ? "1" : "any"}"
                value="${material.actual_quantity ?? 0}"
                ${commonAttributes}
              >
            </label>
          `;
        })
        .join("")}
    </div>
  </div>

  <div class="fiber-run-actions">
    <button class="save-materials"
      ${run.status === "COMPLETADO" ? "disabled" : ""}>
      Guardar cantidades
    </button>

    ${
      run.status === "COMPLETADO"
        ? `
          <button class="reopen-run">Reabrir tendido</button>

          ${
            run.n8n_status === "ERROR" && run.n8n_sending !== 1
              ? '<button class="retry-run">Reintentar envío a n8n</button>'
              : ""
          }
        `
        : `
          <button class="complete-run">Completar tendido</button>
        `
    }
  </div>
`;

        fiberRunsContainer.appendChild(card);

        // Las cantidades derivadas se calculan a partir de los dos datos capturados.
        setupFiberRunAutomaticMaterials(card);

        // Guardar cantidades
        card
          .querySelector(".save-materials")
          .addEventListener("click", async () => {
            try {
              const inputs = card.querySelectorAll("[data-material-id]");

              for (const input of inputs) {
                const response = await fetch(
                  `/api/fiber-runs/${run.id}/materials/${input.dataset.materialId}`,
                  {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      actual_quantity: Number(input.value),
                    }),
                  },
                );

                const result = await response.json();

                if (!response.ok) throw new Error(result.message);
              }

              alert("Cantidades guardadas correctamente.");
              await loadFiberRuns(phaseId);
            } catch (error) {
              alert(error.message);
            }
          });

        // Completar tendido
        const completeButton = card.querySelector(".complete-run");

        if (completeButton) {
          completeButton.addEventListener("click", async () => {
            if (!confirm(`¿Completar ${run.name}?`)) return;

            try {
              const response = await fetch(
                `/api/fiber-runs/${run.id}/complete`,
                { method: "PATCH" },
              );

              const result = await response.json();

              if (!response.ok) throw new Error(result.message);

              alert(
                result.n8n?.sent
                  ? "Tendido completado. Reporte enviado a n8n."
                  : result.n8n?.error
                    ? `Tendido completado. Error de n8n: ${result.n8n.error}`
                    : "Tendido completado.",
              );

              await loadConstructionPhases();
              await loadFiberRuns(phaseId);
            } catch (error) {
              alert(error.message);
            }
          });
        }

        // Reabrir tendido
        const reopenButton = card.querySelector(".reopen-run");

        if (reopenButton) {
          reopenButton.addEventListener("click", async () => {
            if (!confirm(`¿Reabrir ${run.name}?`)) return;

            try {
              const response = await fetch(`/api/fiber-runs/${run.id}/reopen`, {
                method: "PATCH",
              });

              const result = await response.json();

              if (!response.ok) throw new Error(result.message);

              alert("Tendido reabierto.");
              await loadConstructionPhases();
              await loadFiberRuns(phaseId);
            } catch (error) {
              alert(error.message);
            }
          });
        }

        // Reintentar envío a n8n
        const retryButton = card.querySelector(".retry-run");

        if (retryButton) {
          retryButton.addEventListener("click", async () => {
            if (!confirm(`¿Reintentar el envío de ${run.name} a n8n?`)) return;

            try {
              retryButton.disabled = true;
              retryButton.textContent = "Enviando...";

              const response = await fetch(`/api/fiber-runs/${run.id}/retry`, {
                method: "POST",
              });

              const result = await response.json();

              if (!response.ok) throw new Error(result.message);

              alert("Reporte enviado correctamente a n8n.");

              await loadFiberRuns(phaseId);
            } catch (error) {
              alert(error.message);
              await loadFiberRuns(phaseId);
            }
          });
        }
      });
  } catch (error) {
    console.error(error);
    fiberRunsContainer.innerHTML = `<p>${error.message}</p>`;
  }
}

// ======================================================
// DISTRIBUCIÓN DE MATERIALES POR NAP
// ======================================================

async function loadNapDistribution(phaseId) {
  try {
    fiberRunsContainer.innerHTML = "";
    napDistributionContainer.innerHTML = "<p>Cargando distribución...</p>";

    const response = await fetch(`/api/construction-phases/${phaseId}/naps`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "No se pudo cargar la distribución.");
    }

    napDistributionContainer.innerHTML = `
      <h2>${result.phase.name} | Distribución de NAP</h2>
    `;

    result.data.forEach((group) => {
      const groupCard = document.createElement("section");
      groupCard.className = "card nap-distribution-group";
      groupCard.innerHTML = `
        <div class="distribution-group-header">
          <div>
            <h3>${group.display_code}</h3>
            <span class="distribution-group-code">${group.name}</span>
          </div>
          <span class="distribution-group-count">${group.naps.length} NAP</span>
        </div>
        <div class="nap-distribution-list"></div>
      `;

      const list = groupCard.querySelector(".nap-distribution-list");
      group.naps.forEach((nap) => {
        const card = document.createElement("article");
        card.className = "card nap-distribution-card";
        const n8nStatus = nap.n8n_sending === 1
          ? "ENVIANDO"
          : nap.n8n_needs_update
            ? "ACTUALIZAR"
            : nap.n8n_status === "SENT"
              ? "ENVIADO"
              : nap.n8n_status === "ERROR" ? "ERROR" : "PENDIENTE";

        card.innerHTML = `
          <div class="nap-distribution-header">
            <div>
              <h4>NAP ${String(nap.number).padStart(2, "0")}</h4>
              <span class="nap-distribution-meters">
                Metraje: ${nap.meters === null ? "Pendiente" : `${nap.meters} m`} · Fleje asignado: ${nap.fleje_allocation?.pieces ?? 0} pza
              </span>
            </div>
            <div class="nap-distribution-status">
              <span class="distribution-badge in-progress">EDITABLE</span>
              <span class="distribution-badge ${nap.n8n_sending === 1 ? "sending" : nap.n8n_status === "SENT" && !nap.n8n_needs_update ? "sent" : nap.n8n_status === "ERROR" ? "error" : "pending"}">n8n: ${n8nStatus}</span>
            </div>
          </div>
          ${nap.n8n_last_error ? `<p class="error-message">Error: ${nap.n8n_last_error}</p>` : ""}
          <div class="nap-distribution-materials">
            <h5>Materiales utilizados</h5>
            <div class="distribution-materials-grid">
              ${nap.materials.map((material) => {
                const isDerived = [
                  "Fleje",
                  "Tensores",
                  "Herrajes tipo D",
                  "Remates para acero"
                ].includes(material.name);
                const isFixed = material.name === "NAP" || material.name === "Splitter";
                const isOptional = material.name === "Splitter 1x2";
                const displayName = material.name === "Splitter"
                  ? "Splitter 1x8"
                  : material.name;
                const displayUnit = material.name === "Fleje"
                  ? "m calculados"
                  : material.unit;

                return `
                  <label class="distribution-material">
                    <span>${displayName}</span>
                    <small>${isOptional ? "opcional · " : ""}${displayUnit}</small>
                    <input
                      type="number"
                      min="0"
                      step="${material.unit === "pza" ? "1" : "any"}"
                      value="${isFixed ? "1" : material.actual_quantity ?? ""}"
                      data-material-id="${material.id}"
                      data-material-name="${material.name}"
                      data-material-unit="${material.unit}"
                      ${isDerived || isFixed ? "readonly" : ""}
                    >
                  </label>
                `;
              }).join("")}
            </div>
          </div>
          <div class="nap-distribution-actions">
            <button class="save-nap-distribution">Guardar cantidades</button>
            <button class="complete-nap-distribution" ${nap.n8n_sending === 1 ? "disabled" : ""}>
              ${nap.n8n_status === "SENT" && !nap.n8n_needs_update ? "Enviar nuevamente" : nap.n8n_needs_update ? "Actualizar reporte en n8n" : nap.n8n_status === "ERROR" ? "Reintentar envío" : "Enviar reporte a n8n"}
            </button>
          </div>
        `;
        list.appendChild(card);

        // Los campos derivados se recalculan en pantalla al modificar sus cantidades base.
        function recalculateDerivedMaterials() {
          const getInput = (name) => card.querySelector(
            `[data-material-name="${name}"]`
          );
          const getNumber = (name) => {
            const input = getInput(name);
            const value = input ? Number(input.value) : 0;
            return Number.isFinite(value) ? value : 0;
          };
          const setValue = (name, value) => {
            const input = getInput(name);
            if (input) input.value = String(value);
          };

          const flejeMeters = Number((getNumber("Postes que se flejó") * 1.5).toFixed(2));
          setValue("Fleje", flejeMeters);
          setValue("Tensores", getNumber("Postería total") * 2);
          setValue("Herrajes tipo D", getNumber("Postes que se flejó") * 2);
          setValue("Remates para acero", getNumber("Acero") * 2);
          setValue("NAP", 1);
          setValue("Splitter", 1);
        }

        card.querySelectorAll(
          '[data-material-name="Postería total"], ' +
          '[data-material-name="Postes que se flejó"], ' +
          '[data-material-name="Acero"]'
        ).forEach((input) => {
          input.addEventListener("input", recalculateDerivedMaterials);
        });

        recalculateDerivedMaterials();

        async function saveNapMaterials() {
          // Asegurar que el payload guardado siempre use los valores calculados más recientes.
          recalculateDerivedMaterials();

          const inputs = card.querySelectorAll("[data-material-id]");
          for (const input of inputs) {
            const raw = input.value.trim();
            const value = raw === "" ? null : Number(raw);
            if (value !== null && (!Number.isFinite(value) || value < 0)) {
              throw new Error(`Cantidad inválida en ${input.dataset.materialName}.`);
            }
            if (
              value !== null &&
              input.dataset.materialUnit === "pza" &&
              !Number.isInteger(value)
            ) {
              throw new Error(`${input.dataset.materialName} solo acepta piezas enteras.`);
            }
            const saveResponse = await fetch(
              `/api/naps/${nap.id}/distribution-materials/${input.dataset.materialId}`,
              {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ actual_quantity: value })
              }
            );
            const saveResult = await saveResponse.json();
            if (!saveResponse.ok) throw new Error(saveResult.message);
          }
        }

        card.querySelector(".save-nap-distribution").addEventListener("click", async (event) => {
          const button = event.currentTarget;
          try {
            button.disabled = true;
            button.textContent = "Guardando...";
            await saveNapMaterials();
            alert(`Cantidades de NAP ${nap.number} guardadas.`);
            await loadNapDistribution(phaseId);
          } catch (error) {
            alert(error.message);
            button.disabled = false;
            button.textContent = "Guardar cantidades";
          }
        });

        card.querySelector(".complete-nap-distribution").addEventListener("click", async (event) => {
          const button = event.currentTarget;
          if (!confirm(`¿Enviar o actualizar el reporte individual de NAP ${nap.number} en n8n?`)) return;
          try {
            button.disabled = true;
            button.textContent = "Enviando...";
            await saveNapMaterials();
            const sendResponse = await fetch(`/api/naps/${nap.id}/distribution/complete`, { method: "PATCH" });
            const sendResult = await sendResponse.json();
            if (!sendResponse.ok) throw new Error(sendResult.message || sendResult.error);
            showNapSendToast(Boolean(sendResult.n8n?.sent));
            await loadNapDistribution(phaseId);
          } catch (error) {
            console.error("Error al enviar reporte de distribución NAP:", error);
            showNapSendToast(false);
            await loadNapDistribution(phaseId);
          }
        });
      });

      napDistributionContainer.appendChild(groupCard);
    });
  } catch (error) {
    console.error("Error al cargar distribución NAP:", error);
    napDistributionContainer.innerHTML = `<p>${error.message}</p>`;
  }
}

// Obtener el avance de las seis fases reales para el Panel principal.
async function loadDashboardConstructionProgress() {
  const container = document.getElementById("dashboard-phase-progress");

  try {
    const response = await fetch(
      `/api/construction-phases?project_id=${activeProjectId}`
    );
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error("No se pudieron cargar las fases constructivas.");
    }

    const phases = result.data || [];

    const progressData = await Promise.all(
      phases.map(async (phase) => {
        // Fases 1 a 3: progreso por tendidos completados.
        if (Number(phase.number) <= 3) {
          return {
            ...phase,
            type: "tendidos",
            total: Number(phase.total_runs) || 0,
            completed: Number(phase.completed_runs) || 0
          };
        }

        // Fases 4 a 6: progreso por NAP terminadas.
        const napsResponse = await fetch(
          `/api/construction-phases/${phase.id}/naps`
        );
        const napsResult = await napsResponse.json();

        if (!napsResponse.ok || !napsResult.success) {
          throw new Error(
            `No se pudo consultar la distribución NAP de la fase ${phase.number}.`
          );
        }

        const naps = (napsResult.data || []).flatMap(
          (group) => group.naps || []
        );

        return {
          ...phase,
          type: "naps",
          total: naps.length,
          completed: naps.filter(
            (nap) => nap.construction_status === "TERMINADA"
          ).length
        };
      })
    );

    renderDashboardProgress(progressData);
    return progressData;
  } catch (error) {
    console.error("Error al cargar las fases del Panel principal:", error);

    if (container) {
      container.innerHTML = `
        <div class="card">
          <p>No fue posible cargar el avance de las seis fases.</p>
        </div>
      `;
    }

    return [];
  }
}

// Mostrar las seis fases reales en el Panel principal.
function renderDashboardProgress(phases) {
  const container = document.getElementById("dashboard-phase-progress");

  if (!container) return;

  container.innerHTML = "";

  phases.forEach((phase) => {
    const total = Number(phase.total) || 0;
    const completed = Number(phase.completed) || 0;
    const percentage =
      total === 0 ? 0 : Math.round((completed / total) * 100);

    const item = document.createElement("div");
    item.className = "dashboard-phase-item";

    const header = document.createElement("div");
    header.className = "dashboard-phase-header";

    const name = document.createElement("strong");
    name.textContent = `Fase ${phase.number}`;

    const count = document.createElement("span");
    const unitLabel = phase.type === "tendidos" ? "tendidos" : "NAP";
    count.textContent = `${completed} / ${total} ${unitLabel} · ${percentage}%`;

    header.append(name, count);

    const progressBar = document.createElement("div");
    progressBar.className = "dashboard-phase-bar";

    const fill = document.createElement("div");
    fill.className = "dashboard-phase-fill";
    fill.style.width = `${percentage}%`;

    progressBar.appendChild(fill);
    item.append(header, progressBar);
    container.appendChild(item);
  });
}

document.querySelectorAll(".dashboard-shortcut").forEach((button) => {
  button.addEventListener("click", () => {
    const section = button.dataset.go;

    navigateTo(section);

    if (section === "tendidos") {
      loadConstructionPhases();
    }
  });
});


// ======================================================
// RED GENERAL
// ======================================================
const redGeneralSection = document.getElementById('red-general-section');
const redMaterialNapSelect = document.getElementById('red-material-nap');
const redPowerNapSelect = document.getElementById('red-power-nap');
const redMaterialEntry = document.getElementById('red-material-entry');

function setProjectNavigation(projectName) {
  navLinks.forEach(link => {
    link.hidden = projectName === 'Red General' ? link.dataset.section !== 'red-general' : link.dataset.section === 'red-general';
  });
}

function redEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function redApi(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const result = await response.json();
  if (!response.ok || result.success === false) throw new Error(result.message || 'No se pudo completar la operación.');
  return result;
}

async function loadRedGeneralNaps() {
  try {
    const result = await redApi('/api/red-general/naps');
    for (const select of [redMaterialNapSelect, redPowerNapSelect]) {
      const previous = select.value;
      select.innerHTML = '<option value="">Selecciona una NAP</option>';
      result.data.forEach(nap => {
        const option = document.createElement('option');
        option.value = nap.id;
        option.textContent = nap.name;
        select.appendChild(option);
      });
      if ([...select.options].some(option => option.value === previous)) select.value = previous;
    }
    await loadRedGeneralHistory();
  } catch (error) {
    document.getElementById('red-material-history').textContent = error.message;
  }
}

document.getElementById('red-nap-form').addEventListener('submit', async event => {
  event.preventDefault();
  const input = document.getElementById('red-nap-name');
  try {
    await redApi('/api/red-general/naps', { method: 'POST', body: JSON.stringify({ name: input.value }) });
    input.value = '';
    await loadRedGeneralNaps();
    document.getElementById('red-material-message').textContent = 'NAP creada correctamente.';
  } catch (error) { document.getElementById('red-material-message').textContent = error.message; }
});

function updateRedCalculations() {
  const meters = Number(document.getElementById('red-meters').value || 0);
  const totalPoles = Number(document.getElementById('red-poles-total').value || 0);
  const strapped = Number(document.getElementById('red-poles-strapped').value || 0);
  const aceroInput = document.querySelector('[data-red-material="Acero"]');
  const acero = Number(aceroInput?.value || 0);

  document.getElementById('red-reel-preview').textContent = meters > 500 ? '1000 m' : '500 m';
  document.getElementById('red-fleje-preview').textContent = `${Math.ceil(strapped * 1.5 / 30)} pzas`;

  const automatic = {
    'Tensores TotalPlay': totalPoles * 2,
    'Herrajes tipo D': strapped * 2,
    'Remates de aceros': acero * 2
  };
  Object.entries(automatic).forEach(([name, quantity]) => {
    const input = document.querySelector(`[data-red-material="${name}"]`);
    if (input) input.value = String(quantity);
  });
}
['red-meters','red-poles-total','red-poles-strapped'].forEach(id => {
  document.getElementById(id).addEventListener('input', updateRedCalculations);
});
document.querySelector('[data-red-material="Acero"]').addEventListener('input', updateRedCalculations);
redMaterialNapSelect.addEventListener('change', async () => {
  redMaterialEntry.hidden = !redMaterialNapSelect.value;
  await loadRedGeneralHistory();
});
redPowerNapSelect.addEventListener('change', loadRedGeneralPowerHistory);

document.querySelectorAll('[data-red-tab]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-red-tab]').forEach(tab => tab.classList.toggle('active', tab === button));
  const materials = button.dataset.redTab === 'materials';
  document.getElementById('red-materials-panel').hidden = !materials;
  document.getElementById('red-power-panel').hidden = materials;
}));

document.getElementById('red-material-form').addEventListener('submit', async event => {
  event.preventDefault();
  const message = document.getElementById('red-material-message');
  const materials = {};
  document.querySelectorAll('[data-red-material]').forEach(input => { materials[input.dataset.redMaterial] = Number(input.value || 0); });
  const body = {
    meters: Number(document.getElementById('red-meters').value),
    poles_total: Number(document.getElementById('red-poles-total').value),
    poles_strapped: Number(document.getElementById('red-poles-strapped').value),
    materials
  };
  try {
    const result = await redApi(`/api/red-general/naps/${redMaterialNapSelect.value}/material-movements`, { method: 'POST', body: JSON.stringify(body) });
    message.textContent = result.message || 'Movimiento guardado correctamente.';
    document.getElementById('red-material-form').reset();
    updateRedCalculations();
    await loadRedGeneralHistory();
    await loadRedGeneralInventory();
  } catch (error) { message.textContent = error.message; }
});

async function loadRedGeneralHistory() {
  const napId = redMaterialNapSelect.value;
  const container = document.getElementById('red-material-history');
  if (!napId) { container.textContent = 'Selecciona una NAP para consultar sus movimientos.'; return; }
  try {
    const result = await redApi(`/api/red-general/naps/${napId}/history`);
    if (!result.movements.length) { container.textContent = 'Todavía no hay movimientos registrados.'; return; }
    container.innerHTML = result.movements.map(movement => `
      <article class="red-history-item"><div><strong>Movimiento #${movement.id}</strong><small>${redEscape(movement.created_at)} · ${movement.meters} m de tendido</small></div>
      <span class="red-status ${movement.n8n_status.toLowerCase()}">${
        movement.n8n_status === 'SENT' ? 'Enviado a n8n' :
        movement.n8n_status === 'ERROR' ? 'Error de envío' : 'Pendiente de envío'
      }</span>
      <ul>${movement.materials.map(item => `<li>${redEscape(item.name || item.ItemName)}: <strong>${item.actual_quantity ?? item.cantidad}</strong> ${redEscape(item.unit || '')}</li>`).join('')}</ul>
      <button type="button" data-red-retry="${movement.id}" data-nap="${napId}">${
        movement.n8n_status === 'SENT' ? 'Reenviar a n8n' :
        movement.n8n_status === 'ERROR' ? 'Reintentar envío' : 'Enviar a n8n'
      }</button></article>`).join('');
    container.querySelectorAll('[data-red-retry]').forEach(button => button.addEventListener('click', async () => {
      const movement = result.movements.find(item => String(item.id) === button.dataset.redRetry);
      if (movement?.n8n_status === 'SENT' && !confirm('Este movimiento ya fue enviado. ¿Deseas reenviar el mismo movimiento a n8n? Esto generará un nuevo envío, pero no creará otro movimiento en el historial.')) return;
      button.disabled = true;
      try {
        await redApi(`/api/red-general/naps/${button.dataset.nap}/material-movements/${button.dataset.redRetry}/retry`, { method: 'POST', body: '{}' });
        await loadRedGeneralHistory();
      } catch (error) {
        alert(error.message);
        button.disabled = false;
      }
    }));
  } catch (error) { container.textContent = error.message; }
}

async function loadRedGeneralInventory() {
  const container = document.getElementById('red-inventory-summary');
  try {
    const result = await redApi('/api/red-general/inventory');
    container.innerHTML = result.data.length ? `<div class="red-inventory-grid">${result.data.map(item => `<div><span>${redEscape(item.name)}</span><strong>${item.quantity} ${redEscape(item.unit || '')}</strong></div>`).join('')}</div>` : 'Todavía no hay materiales registrados.';
  } catch (error) { container.textContent = error.message; }
}

document.getElementById('red-power-form').addEventListener('submit', async event => {
  event.preventDefault();
  const message = document.getElementById('red-power-message');
  try {
    await redApi(`/api/red-general/naps/${redPowerNapSelect.value}/power-readings`, { method: 'POST', body: JSON.stringify({ power_dbm: Number(document.getElementById('red-power-value').value), notes: document.getElementById('red-power-notes').value }) });
    message.textContent = 'Medición de potencia guardada.';
    event.target.reset();
    await loadRedGeneralPowerHistory();
  } catch (error) { message.textContent = error.message; }
});

async function loadRedGeneralPowerHistory() {
  const napId = redPowerNapSelect.value;
  const container = document.getElementById('red-power-history');
  if (!napId) { container.textContent = 'Selecciona una NAP para consultar sus mediciones.'; return; }
  try {
    const result = await redApi(`/api/red-general/naps/${napId}/history`);
    container.innerHTML = result.readings.length ? `<h3>Historial de potencia</h3><div class="red-inventory-grid">${result.readings.map(row => `<div><span>${redEscape(row.measured_at)} ${row.notes ? '· '+redEscape(row.notes) : ''}</span><strong>${row.power_dbm} dBm</strong></div>`).join('')}</div>` : 'No hay mediciones registradas.';
  } catch (error) { container.textContent = error.message; }
}
