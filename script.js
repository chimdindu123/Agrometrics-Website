document.querySelectorAll('[data-toggle-password]').forEach(function (button) {
  button.addEventListener('click', function () {
    const input = document.getElementById(button.dataset.togglePassword);
    if (!input) return;
    const showPassword = input.type === 'password';
    input.type = showPassword ? 'text' : 'password';
    button.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
    button.innerHTML = showPassword
      ? '<svg class="uiIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>'
      : '<svg class="uiIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m4 4 16 16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  });
});

const authScreen = document.getElementById('loginPage');
const app = document.getElementById('app');
const authMessage = document.getElementById('messageText');
let pendingEmail = '';
let pendingRecoveryPhone = '';
let verificationPurpose = 'signup';
let currentUser = null;
let toastTimer;
let resendInterval = null;

function maskEmail(email) {
  const parts = String(email || '').split('@');
  if (parts.length !== 2) return email || '';
  const visible = parts[0].slice(0, Math.min(6, Math.max(2, parts[0].length)));
  return visible + '*'.repeat(Math.max(4, parts[0].length - visible.length)) + '@' + parts[1];
}

function startResendCountdown(seconds) {
  const button = document.getElementById('resendCode');
  if (!button) return;
  clearInterval(resendInterval);
  button.innerHTML = 'Resend code in <strong id="resendTimer">05:00</strong>';
  const timer = document.getElementById('resendTimer');
  if (!timer) return;
  let remaining = seconds || 300;
  button.disabled = true;
  const tick = function () {
    const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
    const secs = String(remaining % 60).padStart(2, '0');
    timer.textContent = mins + ':' + secs;
    if (remaining <= 0) {
      clearInterval(resendInterval);
      button.disabled = false;
      button.textContent = 'Resend code';
      return;
    }
    remaining -= 1;
  };
  tick();
  resendInterval = setInterval(tick, 1000);
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove('show');
  }, 2800);
}

async function apiRequest(url, method, data) {
  const options = {
    method: method || 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  };
  if (data) options.body = JSON.stringify(data);

  const response = await fetch(url, options);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Something went wrong.');
  }
  return result;
}

function showAuthForm(formName) {
  const forms = document.querySelectorAll('.userForm');
  forms.forEach(function (form) { form.classList.add('hide'); });
  document.getElementById('messageText').textContent = '';

  const selectedForm = document.getElementById(formName + 'Form');
  if (selectedForm) selectedForm.classList.remove('hide');

  const titles = {
    signup: ['NEW USER?', 'New User?', 'Enter your details to make an account.'],
    login: ['WELCOME BACK', 'Welcome back!', 'Let’s get you right back where you left off'],
    verify: ['EMAIL VERIFICATION', 'Verify your email', 'We have sent code to your email'],
    forgot: ['ACCOUNT RECOVERY', 'Need help with your account?', 'Enter the email address associated with your account and we will send you a link to reset your password.'],
    reset: ['RESET PASSWORD', 'Create a new password', 'Let’s create a new and secure password. Use a minimum of 6 characters, with a mix of letters and numbers.'],
    forgotEmail: ['EMAIL RECOVERY', 'Forgot your email?', 'Enter the phone number linked to your account and the new email address you want to use.']
  };
  const title = titles[formName] || titles.signup;
  document.getElementById('stepText').textContent = title[0];
  document.getElementById('pageTitle').textContent = title[1];
  document.getElementById('pageIntro').textContent = title[2];
}

function showAuthMessage(message, isError) {
  authMessage.textContent = message;
  authMessage.style.color = isError ? '#a9483b' : '#5e853a';
}

function showAuth() {
  currentUser = null;
  const accountMenu = document.getElementById('sideAccountMenu');
  const logoutPrompt = document.getElementById('logoutConfirm');
  if (accountMenu) accountMenu.hidden = true;
  if (logoutPrompt) logoutPrompt.hidden = true;
  const accountToggle = document.getElementById('sideUserToggle');
  if (accountToggle) accountToggle.setAttribute('aria-expanded', 'false');
  app.classList.add('hide');
  authScreen.classList.remove('hide');
  showAuthForm('login');
}

function initials(name) {
  return String(name || 'Farmer').split(' ').filter(Boolean).map(function (part) {
    return part.charAt(0);
  }).join('').substring(0, 2).toUpperCase();
}

function showApp(user) {
  currentUser = user;
  authScreen.classList.add('hide');
  app.classList.remove('hide');

  const name = user.name || 'Farmer';
  const shortName = name.split(' ')[0];
  const userInitials = initials(name);

  document.getElementById('helloName').textContent = shortName;
  document.getElementById('farmerName').textContent = name;
  document.getElementById('farmerType').textContent = (user.farmType || 'Smallholder') + ' farmer';
  document.getElementById('sidePic').textContent = userInitials;
  document.getElementById('userShortcut').textContent = userInitials;
  document.getElementById('userPic').textContent = userInitials;
  document.getElementById('userName').textContent = name;
  document.getElementById('userEmail').textContent = (user.farmType || 'Smallholder') + ' Farmer - ' + (user.location || 'Enugu State');
  document.getElementById('myName').value = name;
  document.getElementById('myEmail').value = user.email;
  document.getElementById('myFarmType').value = user.farmType || 'Smallholder';
  document.getElementById('myPlace').value = user.location || '';
  document.getElementById('myPhone').value = user.phone || '';
  document.getElementById('myFarmSize').value = user.farmSize || '';
  const savedCrops = String(user.cropsGrown || '').split(',').map(function (crop) { return crop.trim(); });
  document.getElementById('myCrops').value = savedCrops[0] || ''; 

  showPage('dashboard');
  loadHarvests();
}

function showPage(pageName) {
  document.querySelectorAll('.page').forEach(function (page) {
    page.classList.remove('active');
  });

  const page = document.getElementById(pageName + 'Page');
  if (page) page.classList.add('active');

  document.querySelectorAll('[data-page]').forEach(function (button) {
    button.classList.toggle('active', button.dataset.page === pageName);
  });

  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo(0, 0);
}

document.querySelectorAll('[data-page]').forEach(function (button) {
  button.addEventListener('click', function () {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll('[data-auth]').forEach(function (button) {
  button.addEventListener('click', function () {
    showAuthForm(button.dataset.auth);
  });
});
document.getElementById('mailHelp').addEventListener('click', function () { showAuthForm('forgotEmail'); });
document.querySelectorAll('[data-provider]').forEach(function (button) {
  button.addEventListener('click', function () {
    showAuthMessage(button.dataset.provider + ' sign-in is shown in the design, but provider authentication has not been configured for this project. Use email and password for now.', true);
  });
});

const codeDigits = document.querySelectorAll('.codeBox');
codeDigits.forEach(function (digit, index) {
  digit.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(-1);
    document.getElementById('codeValue').value = Array.from(codeDigits).map(function (box) { return box.value; }).join('');
    if (this.value && index < codeDigits.length - 1) codeDigits[index + 1].focus();
  });
  digit.addEventListener('keydown', function (event) {
    if (event.key === 'Backspace' && !this.value && index > 0) codeDigits[index - 1].focus();
  });
  digit.addEventListener('paste', function (event) {
    const pasted = (event.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    codeDigits.forEach(function (box, boxIndex) { box.value = pasted[boxIndex] || ''; });
    document.getElementById('codeValue').value = pasted;
    codeDigits[Math.min(pasted.length, codeDigits.length - 1)].focus();
  });
});

document.getElementById('signupForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  const password = document.getElementById('signPass').value;
  const confirmPassword = document.getElementById('signConfirm').value;

  if (password !== confirmPassword) {
    showAuthMessage('The passwords do not match.', true);
    return;
  }

  try {
    const result = await apiRequest('/api/auth/register', 'POST', {
      name: document.getElementById('signName').value,
      email: document.getElementById('signEmail').value,
      farmType: 'Smallholder',
      location: '',
      password: password
    });

    pendingEmail = result.email;
    verificationPurpose = 'signup';
    document.getElementById('codeEmail').textContent = maskEmail(pendingEmail);
    document.getElementById('codeValue').value = '';
    document.querySelectorAll('.codeBox').forEach(function (digit) { digit.value = ''; });

    const demoCode = document.getElementById('testCode');
    if (result.demoCode) {
      demoCode.textContent = 'Demo verification code: ' + result.demoCode;
      demoCode.classList.remove('hide');
    } else {
      demoCode.classList.add('hide');
    }
    showAuthForm('verify');
    startResendCountdown(300);
    showAuthMessage(result.message, false);
  } catch (error) {
    showAuthMessage(error.message, true);
  }
});

document.getElementById('verifyForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  if (document.getElementById('codeValue').value.trim().length !== 6) {
    showAuthMessage('Enter all six digits of your verification code.', true);
    return;
  }
  try {
    if (verificationPurpose === 'replacement') {
      const result = await apiRequest('/api/auth/recover-email/verify', 'POST', {
        phone: pendingRecoveryPhone,
        email: pendingEmail,
        code: document.getElementById('codeValue').value.trim()
      });
      clearInterval(resendInterval);
      showAuthForm('login');
      document.getElementById('logEmail').value = pendingEmail;
      showAuthMessage(result.message + ' You can now sign in with your new email address.', false);
      verificationPurpose = 'signup';
      return;
    }
    const result = await apiRequest('/api/auth/verify', 'POST', {
      email: pendingEmail,
      code: document.getElementById('codeValue').value.trim()
    });
    showApp(result.user);
    showToast(result.message);
  } catch (error) {
    showAuthMessage(error.message, true);
  }
});

document.getElementById('resendCode').addEventListener('click', async function () {
  const button = this;
  button.disabled = true;
  try {
    const result = verificationPurpose === 'replacement'
      ? await apiRequest('/api/auth/recover-email/resend', 'POST', { phone: pendingRecoveryPhone, email: pendingEmail })
      : await apiRequest('/api/auth/resend', 'POST', { email: pendingEmail });
    if (result.demoCode) {
      const demoCode = document.getElementById('testCode');
      demoCode.textContent = 'Demo verification code: ' + result.demoCode;
      demoCode.classList.remove('hide');
    }
    startResendCountdown(300);
    showAuthMessage(result.message, false);
  } catch (error) {
    button.disabled = false;
    showAuthMessage(error.message, true);
  }
});

const rememberedEmail = localStorage.getItem('agrometricsRememberedEmail');
if (rememberedEmail) {
  document.getElementById('logEmail').value = rememberedEmail;
  document.getElementById('rememberMe').checked = true;
}

document.getElementById('loginForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  const loginEmail = document.getElementById('logEmail').value.trim();
  if (document.getElementById('rememberMe').checked) localStorage.setItem('agrometricsRememberedEmail', loginEmail);
  else localStorage.removeItem('agrometricsRememberedEmail');
  try {
    const result = await apiRequest('/api/auth/login', 'POST', {
      email: loginEmail,
      password: document.getElementById('logPass').value
    });
    showApp(result.user);
    showToast(result.message);
  } catch (error) {
    showAuthMessage(error.message, true);
  }
});

document.getElementById('forgotForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  try {
    const email = document.getElementById('forgotMail').value;
    const result = await apiRequest('/api/auth/forgot', 'POST', { email: email });
    pendingEmail = email;
    showAuthForm('reset');
    if (result.demoCode) {
      document.getElementById('newCode').value = result.demoCode;
      showAuthMessage(result.message + ' Demo reset code: ' + result.demoCode, false);
    } else {
      showAuthMessage(result.message, false);
    }
  } catch (error) {
    showAuthMessage(error.message, true);
  }
});

document.getElementById('forgotEmailForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  const phone = document.getElementById('recoveryPhone').value.trim();
  const email = document.getElementById('replacementEmail').value.trim();
  try {
    const result = await apiRequest('/api/auth/recover-email', 'POST', { phone: phone, email: email });
    pendingRecoveryPhone = phone;
    pendingEmail = email;
    verificationPurpose = 'replacement';
    document.getElementById('codeEmail').textContent = maskEmail(email);
    document.getElementById('codeValue').value = '';
    document.querySelectorAll('.codeBox').forEach(function (digit) { digit.value = ''; });
    const demoCode = document.getElementById('testCode');
    if (result.demoCode) {
      demoCode.textContent = 'Demo verification code: ' + result.demoCode;
      demoCode.classList.remove('hide');
    } else {
      demoCode.classList.add('hide');
    }
    showAuthForm('verify');
    startResendCountdown(300);
    showAuthMessage(result.message, false);
  } catch (error) {
    showAuthMessage(error.message, true);
  }
});

document.getElementById('resetForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  if (document.getElementById('newPass').value !== document.getElementById('confirmPass').value) {
    showAuthMessage('Your new passwords do not match.', true);
    return;
  }
  try {
    const result = await apiRequest('/api/auth/reset', 'POST', {
      email: pendingEmail,
      code: document.getElementById('newCode').value.trim(),
      password: document.getElementById('newPass').value
    });
    showAuthForm('login');
    document.getElementById('logEmail').value = pendingEmail;
    showAuthMessage(result.message, false);
  } catch (error) {
    showAuthMessage(error.message, true);
  }
});

function closeAccountMenu() {
  const menu = document.getElementById('sideAccountMenu');
  const toggle = document.getElementById('sideUserToggle');
  menu.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
}

function openLogoutConfirmation() {
  closeAccountMenu();
  document.getElementById('logoutConfirm').hidden = false;
}

function closeLogoutConfirmation() {
  document.getElementById('logoutConfirm').hidden = true;
}

async function signOut() {
  closeAccountMenu();
  closeLogoutConfirmation();
  try {
    await apiRequest('/api/auth/logout', 'POST', {});
  } catch (error) {
    // Clear the local signed-in view even if the session has already expired.
  }
  showAuth();
  showToast('You have signed out.');
}

const sideUserToggle = document.getElementById('sideUserToggle');
const sideAccountMenu = document.getElementById('sideAccountMenu');
sideUserToggle.addEventListener('click', function () {
  const willOpen = sideAccountMenu.hidden;
  sideAccountMenu.hidden = !willOpen;
  sideUserToggle.setAttribute('aria-expanded', String(willOpen));
  closeLogoutConfirmation();
});

document.querySelectorAll('[data-account-action]').forEach(function (button) {
  button.addEventListener('click', function () {
    const action = button.dataset.accountAction;
    closeAccountMenu();
    if (action === 'profile') {
      showPage('account');
    } else if (action === 'help') {
      showPage('account');
      window.setTimeout(function () {
        const support = document.querySelector('#accountPage .supportPrefs');
        if (support) support.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    } else if (action === 'logout') {
      openLogoutConfirmation();
    }
  });
});

document.getElementById('cancelLogout').addEventListener('click', closeLogoutConfirmation);
document.getElementById('confirmLogout').addEventListener('click', signOut);
document.getElementById('logoutAccount').addEventListener('click', openLogoutConfirmation);
document.addEventListener('click', function (event) {
  const sideBottom = document.querySelector('.sideBottom');
  const logoutPrompt = document.getElementById('logoutConfirm');

  // The profile's Sign out button lives outside the sidebar. Do not immediately
  // dismiss the confirmation dialog on the same click that opens it.
  if (!sideBottom.contains(event.target)) closeAccountMenu();

  // Keep the confirmation visible while interacting with it, and close it only
  // when the user clicks elsewhere (not on the Sign out trigger itself).
  const clickedLogoutTrigger = event.target.closest('#logoutAccount, [data-account-action="logout"]');
  if (logoutPrompt && !logoutPrompt.hidden &&
      !logoutPrompt.contains(event.target) && !clickedLogoutTrigger) {
    closeLogoutConfirmation();
  }
});
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    closeAccountMenu();
    closeLogoutConfirmation();
  }
});

document.getElementById('menuBtn').addEventListener('click', function () {
  document.getElementById('sidebar').classList.toggle('open');
});
document.getElementById('userShortcut').addEventListener('click', function () {
  showPage('account');
});
document.getElementById('noticeBtn').addEventListener('click', function () {
  showToast('You are all caught up.');
});

let activeCropFilter = 'all';
function filterCropCards() {
  const searchText = document.getElementById('cropFind').value.toLowerCase().trim();
  document.querySelectorAll('.cropTile').forEach(function (card) {
    const cropName = card.dataset.name;
    const cropType = card.dataset.type;
    const matchesSearch = cropName.includes(searchText);
    const matchesFilter = activeCropFilter === 'all' || cropType.includes(activeCropFilter);
    card.style.display = matchesSearch && matchesFilter ? '' : 'none';
  });
}
document.querySelectorAll('[data-filter]').forEach(function (button) {
  button.addEventListener('click', function () {
    activeCropFilter = button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(function (filterButton) {
      filterButton.classList.toggle('active', filterButton === button);
    });
    filterCropCards();
  });
});
document.getElementById('cropFind').addEventListener('input', filterCropCards);
document.getElementById('searchAll').addEventListener('input', function () {
  const value = this.value.trim();
  if (!value) return;
  const lotWords = ['lot', 'market', 'buyer', 'pepper', 'onion', 'yam'];
  if (lotWords.some(function (word) { return value.toLowerCase().includes(word); })) {
    showPage('marketplace');
    document.getElementById('lotFind').value = value;
    filterLots();
  } else {
    showPage('crops');
    document.getElementById('cropFind').value = value;
    filterCropCards();
  }
});

function filterLots() {
  const search = document.getElementById('lotFind').value.toLowerCase().trim();
  const crop = document.getElementById('lotCrop').value;
  const location = document.getElementById('lotPlace').value;
  const farmType = document.getElementById('lotType').value;
  document.querySelectorAll('#pooledLots .smallLot').forEach(function (lot) {
    const matches = lot.textContent.toLowerCase().includes(search) &&
      (crop === 'all' || lot.dataset.crop === crop) &&
      (location === 'all' || lot.dataset.location === location) &&
      (farmType === 'all' || lot.dataset.farmType === farmType);
    lot.style.display = matches ? '' : 'none';
  });
}
['lotFind', 'lotCrop', 'lotPlace', 'lotType'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', filterLots);
  document.getElementById(id).addEventListener('change', filterLots);
});
document.querySelectorAll('.joinLot').forEach(function (button) {
  button.addEventListener('click', function () {
    showToast('Pooled-lot joining is a design concept and is not connected to real listings yet.');
  });
});
const farmTabMessages = {
  yield: ['Know what good looks like', 'Platform average gap: 15.1%. Onion has the widest reported gap at 21.6%; Plantain has the best result at 5.2%.'],
  health: ['Farm health overview', 'Review soil, disease, labour, storage and pest records. The historical data does not diagnose an individual farm.'],
  calendar: ['Seasonal calendar', 'Historical activity peaks in March, July and October. May and November are quieter.'],
  coops: ['My cooperatives', 'You are not in a cooperative yet. Cooperative membership and pooled-lot services are not connected to a live service in this project.']
};
document.querySelectorAll('[data-farm-tab]').forEach(function (button) {
  button.addEventListener('click', function () {
    document.querySelectorAll('[data-farm-tab]').forEach(function (tab) { tab.classList.toggle('active', tab === button); });
    const info = farmTabMessages[button.dataset.farmTab];
    const content = document.getElementById('farmTabContent');
    content.querySelector('.benchPanel h2').textContent = info[0];
    content.querySelector('.farmNote p').textContent = info[1];
  });
});

document.getElementById('profileForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  try {
    const result = await apiRequest('/api/profile', 'PUT', {
      name: document.getElementById('myName').value,
      farmType: document.getElementById('myFarmType').value,
      location: document.getElementById('myPlace').value,
      phone: document.getElementById('myPhone').value,
      farmSize: document.getElementById('myFarmSize').value,
      cropsGrown: Array.from(document.getElementById('myCrops').selectedOptions).map(function (option) { return option.value; })
    });
    showApp(result.user);
    showPage('account');
    document.getElementById('accountPage').classList.remove('editing');
    ['myName', 'myPhone', 'myPlace', 'myFarmType', 'myFarmSize', 'myCrops'].forEach(function (id) {
      document.getElementById(id).disabled = true;
    });
    document.getElementById('editProfile').textContent = 'Edit details';
    document.getElementById('myStatus').textContent = result.message;
    showToast('Profile updated.');
  } catch (error) {
    document.getElementById('myStatus').textContent = error.message;
  }
});
document.getElementById('editProfile').addEventListener('click', function () {
  const page = document.getElementById('accountPage');
  const editing = !page.classList.contains('editing');
  page.classList.toggle('editing', editing);
  ['myName', 'myPhone', 'myPlace', 'myFarmType', 'myFarmSize', 'myCrops'].forEach(function (id) {
    document.getElementById(id).disabled = !editing;
  });
  this.textContent = editing ? 'Cancel' : 'Edit details';
  if (editing) {
    document.getElementById('myName').focus();
    document.getElementById('myName').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});
document.getElementById('helpButton').addEventListener('click', function () {
  showPage('insights');
});
document.getElementById('contactButton').addEventListener('click', function () {
  showToast('Add your project support email here when it is available.');
});
document.getElementById('myLanguage').addEventListener('change', function () { showToast('Language preference selected: ' + this.value + '. Translation content is not configured yet.'); });
document.getElementById('myNotifications').addEventListener('change', function () { showToast(this.checked ? 'Notifications preference enabled.' : 'Notifications preference disabled.'); });
document.getElementById('saveData').addEventListener('change', function () {
  document.body.classList.toggle('dataSaver', this.checked);
  showToast(this.checked ? 'Data saver enabled.' : 'Data saver disabled.');
});

const harvestModal = document.getElementById('harvestBox');
function openHarvestModal() {
  harvestModal.classList.add('show');
}
function closeHarvestModal() {
  harvestModal.classList.remove('show');
}
const accountAddHarvest = document.getElementById('addHarvest');
if (accountAddHarvest) accountAddHarvest.addEventListener('click', openHarvestModal);
const farmAddHarvestButton = document.getElementById('farmAddHarvest');
if (farmAddHarvestButton) farmAddHarvestButton.addEventListener('click', openHarvestModal);
const firstHarvestButton = document.getElementById('firstHarvest');
if (firstHarvestButton) firstHarvestButton.addEventListener('click', openHarvestModal);
const farmRecordHarvest = document.getElementById('recordHarvest');
if (farmRecordHarvest) farmRecordHarvest.addEventListener('click', openHarvestModal);
document.getElementById('cropDate').valueAsDate = new Date();
document.getElementById('closeHarvestBox').addEventListener('click', closeHarvestModal);
harvestModal.addEventListener('click', function (event) {
  if (event.target === harvestModal) closeHarvestModal();
});

document.getElementById('harvestForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  try {
    const result = await apiRequest('/api/harvests', 'POST', {
      crop: document.getElementById('cropName').value,
      quantity: document.getElementById('cropAmount').value,
      date: document.getElementById('cropDate').value,
      location: document.getElementById('cropPlace').value
    });
    closeHarvestModal();
    this.reset();
    document.getElementById('cropStatus').textContent = '';
    showToast(result.message);
    loadHarvests();
  } catch (error) {
    document.getElementById('cropStatus').textContent = error.message;
  }
});

async function loadHarvests() {
  const list = document.getElementById('harvestList');
  try {
    const result = await apiRequest('/api/harvests', 'GET');
    if (list) list.innerHTML = '';
    const farmList = document.getElementById('farmHarvestList');
    if (farmList) farmList.innerHTML = '';
    if (!result.harvests.length) {
      if (list) list.innerHTML = '<p class="emptyRecords">No harvest records yet. Use “Add harvest” to save your first entry.</p>';
      if (farmList) farmList.innerHTML = '<p class="emptyRecords">No harvest records yet. Add your first harvest to start tracking.</p>';
      document.getElementById('harvestTitle').textContent = 'Add your first harvest';
      document.getElementById('harvestText').textContent = 'You have not added a harvest yet. Start tracking yield and find farmers to sell with.';
      return;
    }
    document.getElementById('harvestTitle').textContent = result.harvests.length + ' harvest record' + (result.harvests.length === 1 ? '' : 's') + ' saved';
    document.getElementById('harvestText').textContent = 'Your saved harvest records are ready to review below.';

    result.harvests.forEach(function (harvest) {
      const row = document.createElement('div');
      row.className = 'harvestRow';
      const details = document.createElement('div');
      const crop = document.createElement('b');
      crop.textContent = harvest.crop;
      const info = document.createElement('p');
      info.textContent = harvest.date + (harvest.location ? ' · ' + harvest.location : '');
      details.appendChild(crop);
      details.appendChild(info);
      const quantity = document.createElement('strong');
      quantity.textContent = harvest.quantity + ' tons';
      row.appendChild(details);
      row.appendChild(quantity);
      if (list) list.appendChild(row);
      if (farmList) farmList.appendChild(row.cloneNode(true));
    });
  } catch (error) {
    if (list) list.innerHTML = '<p class="emptyRecords">Please sign in again to view your harvest records.</p>';
    if (document.getElementById('farmHarvestList')) document.getElementById('farmHarvestList').innerHTML = '<p class="emptyRecords">Please sign in again to view your harvest records.</p>';
  }
}

async function loadDashboardData() {
  try {
    const data = await apiRequest('/api/dashboard', 'GET');
    const cards = document.querySelectorAll('.statCard');
    data.stats.forEach(function (stat, index) {
      if (cards[index]) {
        cards[index].querySelector('.statTop span').textContent = stat.label;
        cards[index].querySelector('strong').textContent = stat.value;
        cards[index].querySelector('small').textContent = stat.note;
      }
    });
  } catch (error) {
    showToast('Dashboard summary is using the built-in historical values.');
  }
}

async function startWebsite() {
  try {
    const result = await apiRequest('/api/auth/me', 'GET');
    showApp(result.user);
  } catch (error) {
    showAuth();
  }
}
startWebsite();
