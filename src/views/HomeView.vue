<template>
  <div class="home" :class="{ 'manage-on': manageMode }">
    <header class="header">
      <div class="header-content">
        <div class="brand">
          <div class="title-wrapper">
            <div class="title-icon-wrapper">
              <svg class="title-icon" viewBox="0 0 24 24" fill="none">
                <path d="M3 17L9 11L13 15L21 7" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M17 7H21V11" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <h1 class="title">实时基金跟踪</h1>
          </div>

        </div>
        <div class="actions">
          <button class="news-btn market-btn" @click="$router.push('/market')" title="市场量能">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M3 21h18M7 21v-8M12 21V6M17 21v-5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span>量能</span>
          </button>
          <button class="news-btn" @click="$router.push('/news')" title="基金资讯">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M18 14h-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <path d="M15 18h-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <path d="M10 6h8v4h-8V6Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>资讯</span>
          </button>
          <div class="view-mode-toggle">
            <button 
              class="view-mode-btn"
              :class="{ active: store.viewMode === 'list' }"
              @click="store.viewMode = 'list'"
              title="列表视图"
            >
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
            <button 
              class="view-mode-btn"
              :class="{ active: store.viewMode === 'grid' }"
              @click="store.viewMode = 'grid'"
              title="网格视图"
            >
              <svg viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="7" height="7" stroke="currentColor" stroke-width="2"/>
                <rect x="14" y="3" width="7" height="7" stroke="currentColor" stroke-width="2"/>
                <rect x="3" y="14" width="7" height="7" stroke="currentColor" stroke-width="2"/>
                <rect x="14" y="14" width="7" height="7" stroke="currentColor" stroke-width="2"/>
              </svg>
            </button>
          </div>
          <button
            class="refresh-btn"
            @click="store.fetchFavorites(true)"
            :disabled="store.loading"
            :title="store.lastUpdateTime ? `最后更新: ${store.lastUpdateTime}` : '手动刷新数据'"
          >
            <svg :class="{ spinning: store.loading }" viewBox="0 0 24 24" fill="none">
              <path d="M23 4v6h-6M1 20v-6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <button
            class="user-btn"
            :class="{ 'logged-in': authStore.isLoggedIn }"
            @click="handleUserClick"
            :title="authStore.isLoggedIn ? `已登录: ${authStore.username || authStore.email}` : '点击登录'"
          >
            <svg v-if="!authStore.isLoggedIn" class="user-icon-outline" viewBox="0 0 24 24" fill="none">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
            </svg>
            <svg v-else class="user-icon-filled" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </button>
        </div>
      </div>
    </header>

    <div class="container">
      <div v-if="store.error" class="error-message">
        <svg viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
          <path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <span>{{ store.error }}</span>
      </div>

      <div v-if="store.loading && store.favorites.length === 0" class="loading-state">
        <div class="spinner"></div>
        <p>加载中...</p>
      </div>

      <div v-else-if="store.favorites.length === 0" class="empty-state">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <p>暂无自选基金</p>
      </div>

      <template v-else>
        <div class="search-section">
          <FundSearch @select="handleSearchSelect" />
          <button class="ai-analysis-btn" @click="$router.push('/smart-analysis')" title="AI 智能分析">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3zM18.5 14.5l.95 2.3 2.3.95-2.3.95-.95 2.3-.95-2.3-2.3-.95 2.3-.95.95-2.3z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>智能分析</span>
          </button>
        </div>
        
        <div class="fund-header">
          <div class="toolbar-stats">
            <div class="stat-card-group">
              <div class="stat-card">
                <span class="stat-label">持仓总额</span>
                <span class="stat-value">{{ store.hideAmount ? '********' : `¥${totalHoldingAmount.toFixed(2)}` }}</span>
              </div>
              <button 
                class="hide-amount-btn"
                @click="toggleHideAmount"
                :title="store.hideAmount ? '显示金额' : '隐藏金额'"
              >
                <svg v-if="store.hideAmount" viewBox="0 0 24 24" fill="none">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <line x1="1" y1="1" x2="23" y2="23" stroke="#94A3B8" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="#6366F1" stroke-width="2"/>
                  <circle cx="12" cy="12" r="3" stroke="#6366F1" stroke-width="2"/>
                </svg>
              </button>
            </div>
            <div class="stat-card">
              <span class="stat-label">当日总收益</span>
              <span class="stat-value" :class="{ 'stat-up': totalTodayProfit > 0, 'stat-down': totalTodayProfit < 0 }">
                {{ `${totalTodayProfit >= 0 ? '+' : ''}¥${totalTodayProfit.toFixed(2)}` }}
              </span>
            </div>
          </div>
        </div>
        <div class="fund-toolbar">
          <div class="toolbar-left">
            <h2 class="toolbar-title">
              基金列表
              <span class="count-badge" @dblclick="handleClearCache" title="双击清除缓存并恢复默认数据">
                {{ filteredFavorites.length }}只
              </span>
            </h2>
          </div>
          <button
            class="filter-btn"
            :class="{ active: store.filterMode === 'held' }"
            @click="toggleFilterMode"
            :title="store.filterMode === 'held' ? '显示全部' : '仅显示持有'"
          >
            持
          </button>
          <div class="toolbar-right">
            <button
              v-if="store.viewMode !== 'list'"
              class="toolbar-btn"
              @click="store.toggleSortDirection"
              :title="store.sortDirection === 'desc' ? '当前：降序（点击切换升序）' : '当前：升序（点击切换降序）'"
            >
              <svg v-if="store.sortDirection === 'desc'" viewBox="0 0 24 24" fill="none">
                <path d="M3 4h13M3 8h9M3 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <path d="M17 8l4 4-4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none">
                <path d="M3 4h13M3 8h9M3 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <path d="M17 16l4-4-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span>排序</span>
            </button>
            <button
              class="toolbar-btn"
              :class="{ 'toolbar-btn-active': manageMode }"
              @click="toggleManageMode"
              :title="manageMode ? '退出批量管理' : '批量管理自选基金'"
            >
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M9 11l3 3L22 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span>{{ manageMode ? '完成' : '管理' }}</span>
            </button>
            <button
              class="toolbar-btn"
              @click="showImportDialog = true"
              title="导入基金"
            >
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="#0EA5E9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <polyline points="7 10 12 15 17 10" stroke="#0EA5E9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="12" y1="15" x2="12" y2="3" stroke="#0EA5E9" stroke-width="2" stroke-linecap="round"/>
              </svg>
              <span>导入</span>
            </button>
            <button 
              class="toolbar-btn"
              @click="showExportDialog = true"
              title="导出基金"
            >
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <polyline points="17 8 12 3 7 8" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="12" y1="3" x2="12" y2="15" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/>
              </svg>
              <span>导出</span>
            </button>
          </div>
        </div>

        <div v-if="store.viewMode === 'list'" class="fund-list">
          <FundTablePC
            :funds="filteredTableRows"
            :sort-field="store.sortField"
            :sort-direction="store.sortDirection"
            :hide-amount="store.hideAmount"
            :manage-mode="manageMode"
            :selected-codes="selectedCodes"
            @row-click="handleRowClick"
            @delete="handleDeleteFromTable"
            @holding-click="handleHoldingClick"
            @sort="handleSort"
            @detail-click="handleDetailClick"
            @toggle-select="toggleSelect"
            @toggle-all="toggleAll"
            @rename="handleRenameFund"
          />
        </div>

        <div v-else class="fund-grid">
          <FundCard
            v-for="fund in filteredFavorites"
            :key="fund.code"
            :fund="fund"
            mode="grid"
            :manage-mode="manageMode"
            :selected="selectedCodes.has(fund.code)"
            @delete="handleDelete"
            @detail="handleGridDetail"
            @holding="handleGridHolding"
            @toggle-select="toggleSelect"
          />
        </div>
      </template>
    </div>

    <!-- 批量管理操作条 -->
    <div v-if="manageMode" class="manage-bar">
      <button class="manage-close" @click="toggleManageMode" title="退出管理" aria-label="退出管理">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </button>
      <div class="manage-info">
        <span class="manage-count">已选 <b>{{ selectedCodes.size }}</b> 项</span>
        <span v-if="selectedHeldCount > 0" class="manage-held-warn">其中 {{ selectedHeldCount }} 只有持仓</span>
      </div>
      <div class="manage-actions">
        <button class="manage-btn" @click="smartSelect">智能勾选(无持仓)</button>
        <button
          class="manage-btn manage-btn-danger"
          :disabled="selectedCodes.size === 0 || batchDeleting"
          @click="handleBatchDelete"
        >
          {{ batchDeleting ? '删除中...' : `删除(${selectedCodes.size})` }}
        </button>
      </div>
    </div>

    <footer class="footer">
      <div class="footer-content">
        <!-- <div class="footer-stats">
          <span class="stats-label">访问统计</span>
          <span class="stats-divider">|</span>
          <span class="stats-item">PV <strong>{{ stats.totalPv }}</strong></span>
          <span class="stats-item">UV <strong>{{ stats.totalUv }}</strong></span>
        </div> -->
        <div class="footer-links">
          <router-link to="/suggestions" class="footer-link">建议与问题</router-link>
          <span class="footer-divider">·</span>
          <router-link to="/about" class="footer-link">
            <svg viewBox="0 0 24 24" fill="none" style="width:11px;height:11px;vertical-align:-1px;margin-right:2px">
              <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
              <path d="M12 16v-4M12 8h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            说明
          </router-link>
        </div>
        <div class="footer-copyright">© 2026  Powered by wezin</div>
      </div>
    </footer>

    <!-- 导入对话框 -->
    <div v-if="showImportDialog" class="modal-overlay">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>导入基金</h3>
          <button class="modal-close" @click="showImportDialog = false">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M6 18L18 6M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <div v-if="!authStore.isLoggedIn" class="holding-guest-tip" @click="showImportDialog = false; showLoginModal = true">
            游客仅提供部分功能，数据保存在浏览器容易丢失，建议<span class="holding-guest-highlight">登录</span>后使用
          </div>
          <div class="import-mode-tabs">
            <button
              :class="['mode-tab', { active: importMode === 'withAmount' }]"
              @click="importMode = 'withAmount'"
            >有持仓金额</button>
            <button
              :class="['mode-tab', { active: importMode === 'codeOnly' }]"
              @click="importMode = 'codeOnly'"
            >仅基金代码</button>
          </div>

          <template v-if="importMode === 'withAmount'">
            <div class="import-examples">
              <div class="import-examples-left">
                <p><strong>格式：</strong></p>
                <p>• 基金代码,持有金额</p>
                <p>• 仅基金代码（每行一个）</p>
              </div>
              <div class="import-examples-right">
                <p><strong>示例：</strong></p>
                <div class="import-code-example">
                  000001,10000<br/>
                  000002,20000<br/>
                  000003
                </div>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="import-examples">
              <div class="import-examples-left">
                <p><strong>格式：</strong></p>
                <p>• 支持逗号、竖线、空格、换行等分隔</p>
              </div>
              <div class="import-examples-right">
                <p><strong>示例：</strong></p>
                <div class="import-code-example">
                  000001,000002,000003<br/>
                  或 000001|000002|000003
                </div>
              </div>
            </div>
          </template>

          <div class="import-file-section">
            <label class="import-file-label">
              <input type="file" @change="handleFileImport" accept=".txt,.csv" class="import-file-input" />
              <span class="import-file-btn">📁 选择文件</span>
            </label>
            <span class="import-file-hint">支持 .txt .csv 文件</span>
          </div>

          <textarea
            v-model="importText"
            class="import-textarea"
            :placeholder="importPlaceholder"
          ></textarea>
        </div>
        <div class="modal-footer">
          <button class="modal-btn cancel" @click="showImportDialog = false">取消</button>
          <button class="modal-btn confirm" @click="handleImport">导入</button>
        </div>
      </div>
    </div>

    <!-- 导出对话框 -->
    <div v-if="showExportDialog" class="modal-overlay">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h3>导出基金</h3>
          <button class="modal-close" @click="showExportDialog = false">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M6 18L18 6M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="import-mode-tabs">
            <button
              :class="['mode-tab', { active: exportMode === 'withAmount' }]"
              @click="exportMode = 'withAmount'"
            >有持仓金额</button>
            <button
              :class="['mode-tab', { active: exportMode === 'codeOnly' }]"
              @click="exportMode = 'codeOnly'"
            >仅基金代码</button>
          </div>

          <textarea
            class="import-textarea"
            :value="exportText"
            readonly
          ></textarea>
        </div>
        <div class="modal-footer">
          <button class="modal-btn cancel" @click="showExportDialog = false">关闭</button>
          <div class="modal-btn-group">
            <button class="modal-btn copy-btn" @click="handleCopyExport">
              <svg v-if="!exportCopied" viewBox="0 0 24 24" fill="none" width="16" height="16">
                <rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2"/>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2"/>
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" width="16" height="16">
                <polyline points="20 6 9 17 4 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              {{ exportCopied ? '已复制' : '复制' }}
            </button>
            <button class="modal-btn confirm" @click="handleDownloadExport">
              <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <polyline points="7 10 12 15 17 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              导出文件
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 持仓编辑对话框 -->
    <div v-if="showHoldingDialog" class="modal-overlay holding-overlay">
      <div class="modal holding-modal" @click.stop>
        <div class="modal-header">
          <h3>设置持仓 - {{ selectedFundName }}</h3>
          <button class="modal-close" @click="showHoldingDialog = false">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M6 18L18 6M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <div v-if="!authStore.isLoggedIn" class="holding-guest-tip" @click="showHoldingDialog = false; showLoginModal = true">
            游客仅提供部分功能，数据保存在浏览器容易丢失，建议<span class="holding-guest-highlight">登录</span>后使用
          </div>
          <div class="holding-form">
            <div class="form-group">
              <label>持仓金额（元）</label>
              <input
                v-model.number="holdingForm.amount"
                type="number"
                step="0.01"
                placeholder="请输入持仓金额"
              />
              <span v-if="holdingDiff !== null" class="holding-diff" :class="{ 'increase': holdingDiff > 0, 'decrease': holdingDiff < 0 }">
                {{ holdingDiff > 0 ? '加仓' : '减仓' }} {{ Math.abs(holdingDiff).toFixed(2) }} 元
              </span>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn danger" @click="handleClearHolding">清除</button>
          <div class="modal-btn-group">
            <button class="modal-btn cancel" @click="showHoldingDialog = false">取消</button>
            <button class="modal-btn confirm" @click="handleSaveHolding">保存</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 基金详情弹框 -->
    <FundDetailDialog
      :visible="showDetailDialog"
      :fund="detailFund"
      :hide-amount="store.hideAmount"
      @close="showDetailDialog = false"
      @edit-holding="handleEditHolding"
      @delete="handleDeleteFromDetail"
      @login="showDetailDialog = false; showLoginModal = true"
    />

    <!-- 删除确认弹窗 -->
    <div v-if="showDeleteConfirm" class="modal-overlay" @click.self="showDeleteConfirm = false">
      <div class="modal confirm-modal" @click.stop>
        <div class="confirm-icon">
          <svg viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="#EF4444" stroke-width="2"/>
            <path d="M12 8v4m0 4h.01" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="confirm-content">
          <h3 class="confirm-title">确认删除</h3>
          <p class="confirm-message">{{ deleteConfirmMessage }}</p>
        </div>
        <div class="confirm-actions">
          <button class="modal-btn cancel" @click="showDeleteConfirm = false">取消</button>
          <button class="modal-btn danger-solid" @click="confirmDelete">确认删除</button>
        </div>
      </div>
    </div>

    <!-- 登录弹窗 -->
    <LoginModal
      :visible="showLoginModal"
      @close="showLoginModal = false"
    />

    <!-- 用户菜单 -->
    <UserMenu
      v-if="showUserMenu"
      :visible="showUserMenu"
      :email="authStore.email || ''"
      @close="closeUserMenu"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import axios from 'axios'
import FundCard from '@/components/FundCard.vue'
import FundTablePC from '@/components/FundTablePC.vue'
import FundDetailDialog from '@/components/FundDetailDialog.vue'
import FundSearch from '@/components/FundSearch.vue'
import LoginModal from '@/components/LoginModal.vue'
import UserMenu from '@/components/UserMenu.vue'
import { useFundStore } from '@/stores/fund'
import { useAuthStore } from '@/stores/auth'
import type { FundTableRow, Fund } from '@/types'

interface DayStats {
  date: string
  pv: number
  uv: number
}

interface StatsData {
  totalPv: number
  totalUv: number
  todayPv: number
  todayUv: number
  last7Days: DayStats[]
}

const store = useFundStore()
const authStore = useAuthStore()
const showImportDialog = ref(false)
const showLoginModal = ref(false)
const showUserMenu = ref(false)
const importText = ref('')
const importMode = ref<'withAmount' | 'codeOnly'>('withAmount')

const importPlaceholder = computed(() => {
  return importMode.value === 'withAmount'
    ? '粘贴基金数据，或从文件导入\n\n示例：\n000001,10000\n000002,20000\n000003'
    : '粘贴基金代码，支持任意分隔符\n\n示例：\n000001,000002,000003\n或 000001|000002|000003'
})

const showHoldingDialog = ref(false)
const showExportDialog = ref(false)
const exportMode = ref<'withAmount' | 'codeOnly'>('withAmount')
const exportCopied = ref(false)

const exportText = computed(() => {
  if (exportMode.value === 'codeOnly') {
    return store.favoriteCodes.join(',')
  }
  const lines: string[] = []
  for (const code of store.favoriteCodes) {
    const holding = store.holdings.getHolding(code)
    const amount = holding?.amount || 0
    if (amount > 0) {
      lines.push(`${code},${amount}`)
    } else {
      lines.push(code)
    }
  }
  return lines.join('\n')
})
const showDetailDialog = ref(false)
const showDeleteConfirm = ref(false)
const deleteConfirmMessage = ref('')
const deleteCallback = ref<(() => void) | null>(null)

// ---------- 批量管理 ----------
const manageMode = ref(false)
const batchDeleting = ref(false)
const selectedCodes = reactive(new Set<string>())

const selectedHeldCount = computed(() => {
  let n = 0
  for (const code of selectedCodes) {
    if (store.isHeld(code)) n++
  }
  return n
})

function toggleManageMode() {
  manageMode.value = !manageMode.value
  selectedCodes.clear()
  if (manageMode.value) {
    smartSelect()
  }
}

function toggleSelect(code: string) {
  if (selectedCodes.has(code)) {
    selectedCodes.delete(code)
  } else {
    selectedCodes.add(code)
  }
}

function toggleAll() {
  const codes = filteredFavorites.value.map(f => f.code)
  const allIn = codes.length > 0 && codes.every(c => selectedCodes.has(c))
  codes.forEach(c => selectedCodes.delete(c))
  if (!allIn) {
    codes.forEach(c => selectedCodes.add(c))
  }
}

/** 智能勾选：仅勾选无持仓的基金（保护持仓数据） */
function smartSelect() {
  selectedCodes.clear()
  for (const f of filteredFavorites.value) {
    if (!store.isHeld(f.code)) {
      selectedCodes.add(f.code)
    }
  }
}

async function handleBatchDelete() {
  const codes = Array.from(selectedCodes)
  if (codes.length === 0) return
  const heldCount = selectedHeldCount.value

  deleteConfirmMessage.value = heldCount > 0
    ? `确定要删除选中的 ${codes.length} 只基金吗？\n其中 ${heldCount} 只处于持仓状态，删除后将同时清除其持仓金额与收益数据，且不可恢复！`
    : `确定要删除选中的 ${codes.length} 只基金吗？`
  deleteCallback.value = async () => {
    batchDeleting.value = true
    try {
      await store.removeFavoritesBatch(codes)
    } finally {
      batchDeleting.value = false
      selectedCodes.clear()
      if (store.favorites.length === 0) {
        manageMode.value = false
      }
    }
  }
  showDeleteConfirm.value = true
}
const detailFund = ref<FundTableRow | null>(null)
const selectedFundCode = ref('')
const selectedFundName = ref('')
const holdingForm = ref({ amount: 0 })
const originalAmount = ref(0)
const stats = ref<StatsData>({
  totalPv: 0,
  totalUv: 0,
  todayPv: 0,
  todayUv: 0,
  last7Days: []
})

const holdingDiff = computed(() => {
  const diff = holdingForm.value.amount - originalAmount.value
  if (diff === 0 || isNaN(diff)) return null
  return diff
})

const filteredFavorites = computed(() => {
  if (store.filterMode === 'held') {
    return store.sortedFavorites.filter(fund => store.isHeld(fund.code))
  }
  return store.sortedFavorites
})

const filteredTableRows = computed(() => {
  return filteredFavorites.value.map(fund => store.convertToTableRow(fund))
})

const totalHoldingAmount = computed(() => {
  return filteredFavorites.value.reduce((total, fund) => {
    const holding = store.holdings.getHolding(fund.code)
    return total + (holding ? holding.amount : 0)
  }, 0)
})

const historyProfitCache = ref<number | null>(null)

async function loadHistoryProfit() {
  const tradingDay = store.tradingDay
  const today = new Date().toLocaleDateString('sv-SE')
  if (!tradingDay || tradingDay === today) return

  try {
    const { data } = await axios.get('/api/holdings/profit-analysis')
    if (data.loggedIn && data.history) {
      historyProfitCache.value = data.history
        .filter((r: any) => r.profitDate === tradingDay)
        .reduce((sum: number, r: any) => sum + r.dayProfit, 0)
    }
  } catch {
    // ignore
  }
}

// 当日总收益计算说明：
// 1. 已结算且 settleDate === tradingDay：直接使用数据库结算值（精确）
// 2. 未结算且有当日涨幅数据（盘中）：用 amount × growth / 100 实时估算
// 3. 已结算但 settleDate !== tradingDay（非交易日兜底）：使用最后一次结算值
// 4. 新交易日初始化后到开盘前：settled=0, current_day_profit=0, 无当日涨幅数据 → 显示 0，属正常设计
const totalTodayProfit = computed(() => {
  if (historyProfitCache.value != null) return historyProfitCache.value

  const tradingDay = store.tradingDay || new Date().toLocaleDateString('sv-SE')
  return filteredFavorites.value.reduce((total, fund) => {
    const holding = store.holdings.getHolding(fund.code)
    if (!holding || holding.amount <= 0) return total

    // 已结算（含非交易日：周末/节假日使用上次结算数据，直到新交易日初始化重置）
    if (holding.settled && holding.currentDayProfit != null && holding.settleDate === tradingDay) {
      return total + holding.currentDayProfit
    }

    const jzrq = fund.jzrq || ''
    const gztime = fund.gztime ? fund.gztime.slice(0, 10) : ''

    let growth: number | null = null

    if (jzrq === tradingDay && fund.dayGrowth != null) {
      growth = fund.dayGrowth
    } else if (gztime === tradingDay && fund.gszzl != null) {
      growth = fund.gszzl
    }

    if (growth !== null) {
      return total + (holding.amount * growth / 100)
    }

    if (holding.settled && holding.settleDate && holding.currentDayProfit != null) {
      return total + holding.currentDayProfit
    }

    return total
  }, 0)
})

onMounted(async () => {
  console.log('🚀 HomeView mounted, initializing store...')
  store.init()
  
  try {
    const { data } = await axios.get<StatsData>('/api/stats')
    stats.value = data
  } catch (e) {
    console.error('Failed to fetch stats:', e)
  }

  loadHistoryProfit()
})

onUnmounted(() => {
  store.stopPolling()
})

function toggleHideAmount() {
  store.toggleHideAmount()
}

function toggleFilterMode() {
  const newMode = store.filterMode === 'held' ? 'all' : 'held'
  store.setFilterMode(newMode)
}

const handleUserClick = () => {
  if (authStore.isLoggedIn) {
    // 已登录，显示用户菜单
    showUserMenu.value = !showUserMenu.value
  } else {
    // 未登录，显示登录弹窗
    showLoginModal.value = true
  }
}

const closeUserMenu = () => {
  showUserMenu.value = false
}

async function handleRenameFund(row: FundTableRow) {
  const name = window.prompt('修改基金显示名称（清空后确定 = 恢复官方名称）：', row.fundName)
  if (name === null) return
  const trimmed = name.trim()
  if (trimmed === row.fundName) return

  // 留空 = 恢复官方名称
  if (!trimmed) {
    if (!store.useDatabase) {
      alert('本地模式暂不支持恢复官方名称，请直接输入新名称')
      return
    }
    if (!confirm('恢复为官方名称？')) return
    await store.renameFavorite(row.code, '')
    store.fetchFavorites()
    return
  }

  await store.renameFavorite(row.code, trimmed)
}

function handleDelete(code: string) {  const isHeldFund = store.isHeld(code)
  deleteConfirmMessage.value = isHeldFund 
    ? '该基金当前为持仓状态，删除后将同时清除持仓信息！'
    : '确定要从自选中移除这只基金吗？'
  deleteCallback.value = () => {
    store.removeFavorite(code)
  }
  showDeleteConfirm.value = true
}

function handleDeleteFromTable(row: FundTableRow) {
  const isHeldFund = store.isHeld(row.code)
  deleteConfirmMessage.value = isHeldFund 
    ? '该基金当前为持仓状态，删除后将同时清除持仓信息！'
    : '确定要从自选中移除这只基金吗？'
  deleteCallback.value = () => {
    store.removeFavorite(row.code)
  }
  showDeleteConfirm.value = true
}

function handleRowClick(row: FundTableRow) {
  detailFund.value = row
  showDetailDialog.value = true
}

function handleHoldingClick(row: FundTableRow) {
  showHoldingDialog.value = true
  selectedFundCode.value = row.code
  selectedFundName.value = row.fundName
  
  const holding = store.holdings.getHolding(row.code)
  if (holding) {
    holdingForm.value.amount = holding.amount
    originalAmount.value = holding.amount
  } else {
    holdingForm.value.amount = 0
    originalAmount.value = 0
  }
}

function handleDetailClick(row: FundTableRow) {
  detailFund.value = row
  showDetailDialog.value = true
}

function handleGridDetail(fund: Fund) {
  const row = store.convertToTableRow(fund)
  detailFund.value = row
  showDetailDialog.value = true
}

function handleGridHolding(fund: Fund) {
  showHoldingDialog.value = true
  selectedFundCode.value = fund.code
  selectedFundName.value = fund.name
  
  const holding = store.holdings.getHolding(fund.code)
  if (holding) {
    holdingForm.value.amount = holding.amount
    originalAmount.value = holding.amount
  } else {
    holdingForm.value.amount = 0
    originalAmount.value = 0
  }
}

function handleEditHolding(row: FundTableRow) {
  handleHoldingClick(row)
}

function handleDeleteFromDetail(row: FundTableRow) {
  const isHeldFund = store.isHeld(row.code)
  deleteConfirmMessage.value = isHeldFund 
    ? '该基金当前为持仓状态，删除后将同时清除持仓信息！'
    : '确定要从自选中移除这只基金吗？'
  deleteCallback.value = () => {
    store.removeFavorite(row.code)
    showDetailDialog.value = false
  }
  showDeleteConfirm.value = true
}

function confirmDelete() {
  if (deleteCallback.value) {
    deleteCallback.value()
    deleteCallback.value = null
  }
  showDeleteConfirm.value = false
}

  async function handleSaveHolding() {
    try {
      if (holdingForm.value.amount > 0) {
        const fund = store.favoriteFunds.find(f => f.code === selectedFundCode.value)
        const currentNav = fund?.nav || 1
        
        await store.holdings.setHoldingByAmount(
          selectedFundCode.value,
          selectedFundName.value,
          holdingForm.value.amount,
          currentNav
        )
        
        if (store.useDatabase) {
          await store.holdings.loadFromDatabase()
        }
      } else {
        await store.holdings.removeHolding(selectedFundCode.value)
      }
      showHoldingDialog.value = false
      
      if (detailFund.value && detailFund.value.code === selectedFundCode.value) {
        const fund = store.favoriteFunds.find(f => f.code === selectedFundCode.value)
        if (fund) {
          detailFund.value = store.convertToTableRow(fund)
        }
      }
    } catch (error: any) {
      console.error('保存持仓失败:', error)
      alert('保存失败: ' + (error?.response?.data?.error || error?.message || '未知错误'))
    }
  }

  async function handleClearHolding() {
    try {
      await store.holdings.removeHolding(selectedFundCode.value)
      showHoldingDialog.value = false
    } catch (error: any) {
      console.error('清除持仓失败:', error)
      alert('清除失败: ' + (error?.response?.data?.error || error?.message || '未知错误'))
    }
  }

function handleSearchSelect(_code: string) {
  store.fetchFavorites()
}

function handleCopyExport() {
  navigator.clipboard.writeText(exportText.value).then(() => {
    exportCopied.value = true
    setTimeout(() => { exportCopied.value = false }, 2000)
  })
}

function handleDownloadExport() {
  const ext = exportMode.value === 'codeOnly' ? 'txt' : 'csv'
  const blob = new Blob([exportText.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `基金列表_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.${ext}`
  a.click()
  URL.revokeObjectURL(url)
}

async function handleImport() {
  const importedFunds: Array<{ code: string; amount: number }> = []

  if (importMode.value === 'codeOnly') {
    const codes = importText.value.match(/\d{6}/g) || []
    const uniqueCodes = [...new Set(codes)]
    for (const code of uniqueCodes) {
      importedFunds.push({ code, amount: 0 })
    }
  } else {
    const lines = importText.value.split('\n')

    for (let line of lines) {
      line = line.trim()
      if (!line || line.startsWith('#')) continue

      let parts: string[] = []
      if (line.includes('|')) {
        parts = line.split('|').map(p => p.trim())
      } else if (line.includes('\t')) {
        parts = line.split('\t').map(p => p.trim())
      } else if (line.includes(',')) {
        parts = line.split(',').map(p => p.trim())
      } else if (line.includes(' ')) {
        parts = line.split(/\s+/).map(p => p.trim())
      } else {
        parts = [line]
      }

      if (parts.length === 0) continue

      const code = parts[0]
      if (!/^\d{6}$/.test(code)) continue

      const amount = parseFloat(parts[1]) || 0

      importedFunds.push({ code, amount })
    }
  }
  
  console.log('📥 导入解析结果:', importedFunds.length, '只基金')
  console.log('📥 当前 favoriteCodes:', store.favoriteCodes.length, '只:', store.favoriteCodes.slice(0, 5).join(','), '...')
  console.log('📥 useDatabase:', store.useDatabase)
  console.log('📥 页面显示基金数:', store.favoriteFunds.length, '只')
  
  if (importedFunds.length === 0) {
    alert(importMode.value === 'withAmount'
      ? '未找到有效的基金数据\n\n格式：基金代码,持有金额\n或仅基金代码（每行一个）'
      : '未找到有效的基金代码\n\n请输入6位基金代码，支持任意分隔符')
    return
  }
  
  const newFunds = importedFunds.filter(f => !store.favoriteCodes.includes(f.code))
  const fundsWithAmount = importedFunds.filter(f => f.amount > 0)
  
  console.log('📥 newFunds:', newFunds.length, '只')
  console.log('📥 fundsWithAmount:', fundsWithAmount.length, '只')
  
  if (store.useDatabase) {
    if (newFunds.length > 0) {
      const fundsToAdd = newFunds.map(f => ({ code: f.code }))
      await store.addFavoritesBatch(fundsToAdd)
    }
    
    for (const { code, amount } of fundsWithAmount) {
      const fund = store.favoriteFunds.find(f => f.code === code)
      const currentNav = fund?.nav || fund?.gsz || 1
      const fundName = fund?.name || code
      await store.holdings.setHoldingByAmount(code, fundName, amount, currentNav)
    }
    
    store.fetchFavorites()
  } else {
    for (const { code, amount } of importedFunds) {
      const exists = store.favoriteCodes.includes(code)
      
      if (!exists) {
        store.addFavorite(code)
      }
      
      if (amount > 0) {
        const fund = store.favoriteFunds.find(f => f.code === code)
        const currentNav = fund?.nav || fund?.gsz || 1
        const fundName = fund?.name || code
        store.holdings.setHoldingByAmount(code, fundName, amount, currentNav)
      }
    }
    
    store.fetchFavorites()
  }
  
  showImportDialog.value = false
  importText.value = ''
  
  const addedCount = newFunds.length
  const updatedCount = fundsWithAmount.length
  alert(`导入成功！\n\n新增基金：${addedCount} 只\n更新持仓：${updatedCount} 只`)
}

function handleFileImport(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  
  const reader = new FileReader()
  reader.onload = (e) => {
    const content = e.target?.result as string
    importText.value = content
  }
  
  if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
    reader.readAsText(file, 'UTF-8')
  } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
    alert('暂不支持Excel文件，请将Excel另存为CSV或TXT格式后再导入')
    target.value = ''
  } else {
    reader.readAsText(file, 'UTF-8')
  }
  
  target.value = ''
}

function handleSort(field: string) {
  store.setSortField(field)
}

// 双击"基金只数"清除缓存并恢复默认数据
function handleClearCache() {
  const message = '是否需要清理浏览器缓存数据？\n\n此操作将：\n• 清除所有本地存储的基金列表\n• 清除持仓数据\n• 清除估值缓存\n\n确定要继续吗？'

  if (confirm(message)) {
    try {
      // 清除所有相关的localStorage数据
      const keysToRemove = [
        'favoriteFunds',
        'favoriteFundsVersion',
        'heldFunds',
        'fund_holdings',
        'fund_estimate_cache'
      ]

      keysToRemove.forEach(key => {
        localStorage.removeItem(key)
      })

      // 重新初始化store（这会恢复默认基金列表）
      store.init()

      console.log('✅ 已清除缓存并恢复默认数据')
      alert('缓存已清除，将从服务器重新加载数据！')

      // 重新获取数据
      store.fetchFavorites()
    } catch (error) {
      console.error('清除缓存失败:', error)
      alert('清除缓存失败，请重试')
    }
  }
}
</script>

<style scoped>
.home {
  min-height: 100vh;
  background: #F9FAFB;
}

.header {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-bottom: 1px solid #E5E7EB;
  padding: 16px 0;
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.header-content {
  max-width: 1600px;
  margin: 0 auto;
  padding: 0 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brand {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.title-wrapper {
  display: flex;
  align-items: center;
  gap: 12px;
}

.title-icon-wrapper {
  width: 32px;
  height: 32px;
  background: #EF4444;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 2px 4px rgba(239, 68, 68, 0.3);
}

.title-icon {
  width: 18px;
  height: 18px;
}

.title {
  font-size: 18px;
  font-weight: 700;
  color: #111827;
  margin: 0;
}

.actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.view-mode-toggle {
  display: flex;
  gap: 4px;
  background: #F3F4F6;
  padding: 4px;
  border-radius: 8px;
}

.view-mode-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  color: #6B7280;
  transition: all 0.2s;
}

.view-mode-btn svg {
  width: 16px;
  height: 16px;
}

.view-mode-btn:hover {
  background: white;
  color: #374151;
}

.view-mode-btn.active {
  background: white;
  color: #EF4444;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.news-btn {
  height: 32px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px 0 12px;
  background: #FEF2F2;
  border: 1px solid #FECACA;
  border-radius: 16px;
  cursor: pointer;
  color: #374151;
  font-size: 13px;
  font-weight: 600;
  transition: all 0.2s;
}

.news-btn svg {
  width: 15px;
  height: 15px;
  color: #EF4444;
  flex-shrink: 0;
}

.news-btn:hover {
  background: #FEE2E2;
  border-color: #FCA5A5;
  color: #B91C1C;
}

/* 「量能」入口：与资讯按钮同形，蓝色系区分 */
.market-btn {
  background: #EFF6FF;
  border-color: #BFDBFE;
}

.market-btn svg {
  color: #2563EB;
}

.market-btn:hover {
  background: #DBEAFE;
  border-color: #93C5FD;
  color: #1D4ED8;
}

.manage-bar {
  position: fixed;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  z-index: 90;
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: calc(100vw - 32px);
  padding: 10px 14px 10px 12px;
  background: rgba(255, 255, 255, 0.97);
  border: 1px solid #E5E7EB;
  border-radius: 16px;
  box-shadow: 0 10px 32px rgba(15, 23, 42, 0.18);
  backdrop-filter: blur(8px);
}

/* 管理模式：页面底部留白，避免固定操作条遮挡列表最后一行 */
.home.manage-on {
  padding-bottom: 96px;
}

.manage-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border: 1px solid #E5E7EB;
  border-radius: 10px;
  background: #fff;
  color: #6B7280;
  cursor: pointer;
  transition: all 0.2s;
}

.manage-close:hover {
  background: #FEF2F2;
  border-color: #FECACA;
  color: #DC2626;
}

.manage-close svg {
  width: 15px;
  height: 15px;
}

.manage-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.manage-count {
  font-size: 13px;
  color: #374151;
  white-space: nowrap;
}

.manage-count b {
  color: #2563eb;
  font-size: 15px;
}

.manage-held-warn {
  font-size: 11.5px;
  color: #DC2626;
  white-space: nowrap;
}

.manage-actions {
  display: flex;
  gap: 8px;
}

.manage-btn {
  min-height: 38px;
  padding: 8px 16px;
  border: 1px solid #E5E7EB;
  border-radius: 10px;
  background: #fff;
  color: #374151;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.manage-btn:hover:not(:disabled) {
  background: #F3F4F6;
}

.manage-btn-danger {
  background: #DC2626;
  border-color: #DC2626;
  color: #fff;
}

.manage-btn-danger:hover:not(:disabled) {
  background: #B91C1C;
  border-color: #B91C1C;
}

.manage-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  /* 窄屏头部按钮过多，「量能」「资讯」只留图标 */
  .news-btn span {
    display: none;
  }

  .news-btn {
    padding: 0 10px;
  }

  .manage-bar {
    left: 12px;
    right: 12px;
    bottom: 12px;
    transform: none;
    max-width: none;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px;
  }

  .manage-btn {
    padding: 8px 12px;
    font-size: 12.5px;
  }
}

.refresh-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  color: #374151;
  transition: all 0.2s;
}

.refresh-btn:hover:not(:disabled) {
  background: #F3F4F6;
  color: #111827;
}

.refresh-btn svg {
  width: 14px;
  height: 14px;
}

.refresh-btn svg.spinning {
  animation: spin 1s linear infinite;
}

.refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.user-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  color: #9CA3AF;
  transition: all 0.2s;
}

.user-btn:not(.logged-in) {
  border: 1px solid #D1D5DB;
  background: #F3F4F6;
}

.user-btn.logged-in {
  border: none;
  background: transparent;
}

.user-btn:hover {
  background: #F3F4F6;
  color: #374151;
}

.user-btn svg {
  width: 16px;
  height: 16px;
}

.user-icon-outline {
  color: #9CA3AF;
}

.user-icon-filled {
  color: #4F46E5;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.container {
  max-width: 1600px;
  margin: 0 auto;
  padding: 24px 20px;
}

.search-section {
  margin-bottom: 20px;
}

.filter-btn {
  width: 22px;
  height: 22px;
  border: 1.5px solid #D1D5DB;
  border-radius: 50%;
  background: white;
  color: #6B7280;
  font-size: 10px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.filter-btn:hover {
  background: #F9FAFB;
  border-color: #D1D5DB;
  color: #374151;
}

.filter-btn.active {
  background: #3B82F6;
  border-color: #3B82F6;
  color: white;
}

.fund-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding: 6px 0;
  gap: 16px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-title {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0;
}

.fund-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.search-section {
  margin-bottom: 16px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
}

.ai-analysis-group {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  margin-left: -4px;
}

.ai-analysis-btn {
  height: 38px;
  padding: 0 14px 0 11px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%);
  border: none;
  border-radius: 19px;
  cursor: pointer;
  color: white;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.2px;
  transition: all 0.2s ease-out;
  box-shadow: 0 2px 10px rgba(14, 165, 233, 0.3);
}

.ai-analysis-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 16px rgba(14, 165, 233, 0.42);
  background: linear-gradient(135deg, #0284C7 0%, #0891B2 100%);
}

.ai-analysis-btn:active {
  transform: translateY(0);
}

.ai-analysis-btn svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.ai-analysis-text {
  font-size: 12px;
  color: #0EA5E9;
  cursor: pointer;
  white-space: nowrap;
  font-weight: 500;
}

.toolbar-stats {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  justify-content: space-between;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: linear-gradient(135deg, #F8FAFC 0%, #F1F5F9 100%);
  border: 1px solid #E2E8F0;
  border-radius: 8px;
}

.stat-card-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-label {
  font-size: 12px;
  color: #64748B;
  font-weight: 500;
  white-space: nowrap;
}

.stat-value {
  font-size: 14px;
  font-weight: 700;
  color: #0F172A;
  font-family: 'SF Mono', Consolas, monospace;
  white-space: nowrap;
}

.stat-value.stat-up {
  color: #EF4444;
}

.stat-value.stat-down {
  color: #10B981;
}

.hide-amount-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  background: linear-gradient(135deg, #F8FAFC 0%, #F1F5F9 100%);
  color: #64748B;
  cursor: pointer;
  border-radius: 8px;
  border: 1px solid #E2E8F0;
  transition: all 0.2s;
}

.hide-amount-btn:hover {
  background: #E2E8F0;
  color: #475569;
}

.hide-amount-btn svg {
  width: 16px;
  height: 16px;
}

.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 8px;
  background: #EFF6FF;
  color: #3B82F6;
  font-size: 12px;
  font-weight: 600;
  border-radius: 12px;
  margin-left: 8px;
  cursor: pointer;
  user-select: none;
  transition: all 0.2s;
}

.count-badge:hover {
  background: #DBEAFE;
  transform: scale(1.05);
}

.count-badge:active {
  transform: scale(0.98);
}

.toolbar-right {
  display: flex;
  gap: 8px;
}

.toolbar-btn {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px 8px;
  background: white;
  border: 1px solid #E5E7EB;
  border-radius: 6px;
  cursor: pointer;
  color: #6B7280;
  font-size: 11px;
  font-weight: 500;
  transition: all 0.2s;
}

.toolbar-btn svg {
  width: 12px;
  height: 12px;
}

.toolbar-btn:hover {
  background: #F9FAFB;
  border-color: #D1D5DB;
  color: #374151;
}

.toolbar-btn:active {
  transform: translateY(0.5px);
}

.toolbar-btn-active {
  background: #EFF6FF !important;
  border-color: #93C5FD !important;
  color: #2563EB !important;
}

.toolbar-btn-active svg path {
  stroke: currentColor;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: #FEF2F2;
  border: 1px solid #FEE2E2;
  border-radius: 8px;
  color: #DC2626;
  margin-bottom: 24px;
}

.error-message svg {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.loading-state {
  text-align: center;
  padding: 80px 20px;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid #E5E7EB;
  border-top-color: #3B82F6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 16px;
}

.loading-state p {
  font-size: 13px;
  color: #6B7280;
  margin: 0;
}

.empty-state {
  text-align: center;
  padding: 80px 20px;
}

.empty-state svg {
  width: 64px;
  height: 64px;
  color: #D1D5DB;
  margin-bottom: 16px;
}

.empty-state p {
  color: #6B7280;
  margin: 0;
}

.fund-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.fund-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

@media (max-width: 768px) {
  .header-content {
    flex-wrap: nowrap;
  }
  
  .brand {
    flex: 1;
  }
  
  .actions {
    display: flex;
    flex-wrap: nowrap;
    gap: 8px;
  }

  .news-btn {
    padding: 0 10px 0 8px;
    font-size: 12px;
  }

  .container {
    padding: 16px 12px;
  }
  
  .fund-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
  
  .toolbar-title {
    font-size: 14px;
  }
  
  .toolbar-btn {
    padding: 4px 8px;
    font-size: 11px;
    gap: 3px;
  }
  
  .toolbar-btn svg {
    width: 12px;
    height: 12px;
  }
  
  .toolbar-btn span {
    font-size: 10px;
  }
  
  .fund-toolbar {
    gap: 8px;
  }
  
  .fund-header {
    margin-bottom: 6px;
  }
  
  .toolbar-stats {
    gap: 8px;
  }
  
  .stat-card {
    padding: 6px 10px;
    gap: 6px;
  }
  
  .stat-label {
    font-size: 10px;
  }
  
  .stat-value {
    font-size: 12px;
  }
  
  .filter-btn {
    width: 24px;
    height: 24px;
    border: 1px solid #D1D5DB;
    border-radius: 50%;
    background: white;
    color: #374151;
    cursor: pointer;
    font-size: 11px;
    transition: all 0.2s;
  }

  .filter-btn:hover {
    background: #F9FAFB;
    border-color: #9CA3AF;
  }

  .filter-btn.active {
    background: #3B82F6;
    border-color: #3B82F6;
    color: white;
  }
}

/* Modal Styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 12px;
  width: 90%;
  max-width: 500px;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #E5E7EB;
}

.modal-header h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #111827;
}

.modal-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  color: #6B7280;
  transition: all 0.2s;
}

.modal-close:hover {
  background: #F3F4F6;
  color: #111827;
}

.modal-close svg {
  width: 20px;
  height: 20px;
}

.modal-body {
  padding: 24px;
  flex: 1;
  overflow-y: auto;
}

.modal-tip {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #6B7280;
}

.import-mode-tabs {
  display: flex;
  gap: 0;
  margin-bottom: 16px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid #D1D5DB;
}

.mode-tab {
  flex: 1;
  padding: 8px 16px;
  border: none;
  background: #F9FAFB;
  font-size: 13px;
  font-weight: 500;
  color: #6B7280;
  cursor: pointer;
  transition: all 0.2s;
}

.mode-tab:first-child {
  border-right: 1px solid #D1D5DB;
}

.mode-tab.active {
  background: #4F46E5;
  color: #fff;
}

.mode-tab:hover:not(.active) {
  background: #E5E7EB;
}

.import-examples {
  display: flex;
  gap: 0;
  margin: 0 0 16px 0;
  padding: 12px;
  background: #FFFBEB;
  border-radius: 6px;
  border: 1px solid #FDE68A;
  font-size: 12px;
  color: #92400E;
  line-height: 1.8;
}

.import-examples-left {
  flex: 1;
  padding-right: 20px;
}

.import-examples-right {
  flex: 1;
  padding-left: 20px;
  position: relative;
}

.import-examples-right::before {
  content: '';
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: 1px;
  background: #FDE68A;
}

.import-section-title {
  font-weight: 600;
  color: #92400E;
  margin-bottom: 4px;
}

.import-code-example {
  font-family: 'Courier New', monospace;
  padding: 8px;
  border-radius: 4px;
  line-height: 1.6;
}

.import-examples p {
  margin: 2px 0;
}

.import-file-section {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.import-file-label {
  position: relative;
  cursor: pointer;
}

.import-file-input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.import-file-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: white;
  border: 1px solid #D1D5DB;
  border-radius: 6px;
  font-size: 13px;
  color: #374151;
  transition: all 0.2s;
}

.import-file-btn:hover {
  background: #F9FAFB;
  border-color: #9CA3AF;
}

.import-file-hint {
  font-size: 12px;
  color: #9CA3AF;
}

.import-textarea {
  width: 100%;
  min-height: 200px;
  padding: 12px;
  border: 1px solid #E5E7EB;
  border-radius: 8px;
  font-size: 13px;
  font-family: 'Courier New', monospace;
  resize: vertical;
  outline: none;
  transition: all 0.2s;
}

.import-textarea:focus {
  border-color: #3B82F6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.modal-footer {
  display: flex;
  gap: 12px;
  padding: 20px 24px;
  border-top: 1px solid #E5E7EB;
  justify-content: space-between;
}

.modal-btn-group {
  display: flex;
  gap: 12px;
}

.modal-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.modal-btn.cancel {
  background: #F3F4F6;
  color: #6B7280;
}

.modal-btn.cancel:hover {
  background: #E5E7EB;
}

.modal-btn.confirm {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #3B82F6;
  color: white;
}

.modal-btn.confirm:hover {
  background: #2563EB;
}

.modal-btn.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #F3F4F6;
  color: #6B7280;
}

.modal-btn.copy-btn:hover {
  background: #E5E7EB;
}

.modal-btn.danger {
  background: #FEE2E2;
  color: #DC2626;
}

.modal-btn.danger:hover {
  background: #FECACA;
}

.modal-btn.danger-solid {
  background: #EF4444;
  color: white;
}

.modal-btn.danger-solid:hover {
  background: #DC2626;
}

.confirm-modal {
  max-width: 400px;
  padding: 0;
  text-align: center;
}

.confirm-icon {
  padding: 24px 24px 16px;
}

.confirm-icon svg {
  width: 56px;
  height: 56px;
}

.confirm-content {
  padding: 0 24px 8px;
}

.confirm-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
  color: #111827;
}

.confirm-message {
  margin: 0;
  font-size: 14px;
  color: #6B7280;
  line-height: 1.6;
  white-space: pre-line;
}

.confirm-actions {
  display: flex;
  gap: 12px;
  padding: 20px 24px 24px;
  justify-content: center;
}

.footer {
  border-top: 1px solid #E5E7EB;
  padding: 20px 0;
  margin-top: 40px;
  background: white;
}

.footer-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
  text-align: center;
}

.footer-links {
  margin-bottom: 6px;
}

.footer-link {
  font-size: 11px;
  color: #1D4ED8;
  text-decoration: none;
  font-weight: 500;
  transition: color 0.2s;
}

.footer-link:hover {
  color: #1E40AF;
  text-decoration: underline;
}

.footer-divider {
  color: #CBD5E1;
  margin: 0 4px;
}

.footer-stats {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  font-size: 12px;
  color: #6B7280;
}

.stats-label {
  font-weight: 500;
}

.stats-divider {
  color: #D1D5DB;
}

.stats-item {
  padding: 3px 8px;
  border: 1px solid #E5E7EB;
  border-radius: 4px;
  background: #FAFAFA;
  font-size: 12px;
}

.stats-item strong {
  color: #111827;
  margin-left: 3px;
}

.footer-copyright {
  font-size: 13px;
  color: #9CA3AF;
}

.holding-modal {
  max-width: 400px;
}

.holding-overlay {
  z-index: 1100;
}

.holding-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.holding-guest-tip {
  font-size: 12px;
  color: #92400E;
  background: #FFFDF5;
  border: 1px solid #FEF3C7;
  border-radius: 6px;
  padding: 8px 12px;
  margin-bottom: 4px;
  cursor: pointer;
  transition: background 0.2s;
}

.holding-guest-tip:hover {
  background: #FFFBEB;
}

.holding-guest-highlight {
  color: #D97706;
  font-weight: 500;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-size: 14px;
  font-weight: 500;
  color: #374151;
}

.form-group input {
  padding: 10px 12px;
  border: 1px solid #D1D5DB;
  border-radius: 6px;
  font-size: 14px;
  transition: all 0.2s;
}

.form-group input:focus {
  outline: none;
  border-color: #3B82F6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.holding-diff {
  font-size: 12px;
  font-weight: 400;
}

.holding-diff.increase {
  color: #EF4444;
}

.holding-diff.decrease {
  color: #22C55E;
}

.detail-modal {
  max-width: 500px;
}

.detail-fund-code {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #E5E7EB;
}

.code-label {
  font-size: 13px;
  color: #6B7280;
}

.code-value {
  font-size: 14px;
  font-weight: 600;
  color: #3B82F6;
  font-family: 'SF Mono', Consolas, monospace;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  background: #F9FAFB;
  border-radius: 8px;
}

.detail-label {
  font-size: 12px;
  color: #6B7280;
}

.detail-value {
  font-size: 16px;
  font-weight: 700;
  color: #111827;
  font-family: 'SF Mono', Consolas, monospace;
}

.detail-value.up {
  color: #EF4444;
}

.detail-value.down {
  color: #10B981;
}

.detail-date {
  font-size: 11px;
  color: #9CA3AF;
}

.detail-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #E5E7EB;
}

.detail-action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 16px;
  background: white;
  border: 1px solid #E5E7EB;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: #374151;
  transition: all 0.2s;
}

.detail-action-btn svg {
  width: 16px;
  height: 16px;
}

.detail-action-btn:hover {
  background: #F9FAFB;
  border-color: #D1D5DB;
}

.detail-action-btn.danger {
  color: #EF4444;
}

.detail-action-btn.danger:hover {
  background: #FEF2F2;
  border-color: #FEE2E2;
}

.detail-section {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #E5E7EB;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.section-header h4 {
  font-size: 14px;
  font-weight: 600;
  color: #374151;
  margin: 0;
}

.section-tip {
  font-size: 11px;
  color: #9CA3AF;
}

.period-tabs {
  display: flex;
  gap: 4px;
}

.period-tab {
  padding: 4px 10px;
  background: #F3F4F6;
  border: 1px solid #E5E7EB;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
  color: #6B7280;
  transition: all 0.2s;
}

.period-tab:hover {
  background: #E5E7EB;
}

.period-tab.active {
  background: #3B82F6;
  border-color: #3B82F6;
  color: white;
}

.chart-container {
  position: relative;
  height: 150px;
  background: #F9FAFB;
  border-radius: 8px;
  border: 1px solid #E5E7EB;
  margin-bottom: 8px;
}

.trend-chart {
  width: 100%;
  height: 100%;
}

.chart-loading,
.chart-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  font-size: 12px;
  color: #9CA3AF;
}

.chart-summary {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.summary-label {
  font-size: 12px;
  color: #6B7280;
}

.summary-value {
  font-size: 14px;
  font-weight: 600;
  font-family: 'SF Mono', Consolas, monospace;
}

.summary-value.up {
  color: #EF4444;
}

.summary-value.down {
  color: #10B981;
}

.holdings-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.holding-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #F9FAFB;
  border-radius: 6px;
}

.holding-index {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #E5E7EB;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #6B7280;
}

.holding-name {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  color: #374151;
}

.holding-code {
  font-size: 11px;
  color: #9CA3AF;
  font-family: 'SF Mono', Consolas, monospace;
}

.holding-ratio {
  font-size: 12px;
  font-weight: 600;
  color: #3B82F6;
}

.holdings-loading,
.holdings-empty {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: #9CA3AF;
}

.detail-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.detail-tab {
  padding: 8px 16px;
  background: #F3F4F6;
  border: 1px solid #E5E7EB;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: #6B7280;
  transition: all 0.2s;
}

.detail-tab:hover {
  background: #E5E7EB;
}

.detail-tab.active {
  background: #3B82F6;
  border-color: #3B82F6;
  color: white;
}

.tab-content {
  margin-top: 8px;
}

.holdings-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.holdings-table th,
.holdings-table td {
  padding: 8px 12px;
  text-align: left;
  border-bottom: 1px solid #E5E7EB;
}

.holdings-table th {
  background: #F9FAFB;
  font-weight: 600;
  color: #374151;
}

.holdings-table td {
  color: #374151;
}

.holdings-table .ratio-cell {
  color: #3B82F6;
  font-weight: 600;
}
</style>
