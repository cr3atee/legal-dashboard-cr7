export function renderFloatingEditMenu() {
  return `
    <div class="floating-edit-menu" id="floatingEditMenu">
      <div class="floating-add-menu" id="floatingAddMenu"></div>

      <div class="floating-edit-actions">
        <div class="floating-edit-item">
          <span class="floating-edit-label">Добавить виджет</span>
          <button class="floating-edit-btn add" id="addWidgetBtn" type="button" aria-label="Добавить виджет">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>

        <div class="floating-edit-item">
          <span class="floating-edit-label">Сохранить расположение</span>
          <button class="floating-edit-btn save" id="saveLayoutBtn" type="button" aria-label="Сохранить расположение">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
              <path d="M17 21v-8H7v8M7 3v5h8" />
            </svg>
          </button>
        </div>

        <div class="floating-edit-item">
          <span class="floating-edit-label">Сбросить</span>
          <button class="floating-edit-btn reset" id="resetLayoutBtn" type="button" aria-label="Сбросить расположение">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7" />
              <path d="M3 4v6h6" />
            </svg>
          </button>
        </div>
      </div>

      <button class="floating-edit-btn main" id="editDashboardBtn" type="button" title="Редактирование главного меню" aria-label="Редактирование главного меню">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>
    </div>
  `;
}
