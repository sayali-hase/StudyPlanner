
document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  const STORAGE_KEY = 'studyplanner_profile_gender';

  const male = document.getElementById('genderMale');
  const female = document.getElementById('genderFemale');

  const nameInput = document.getElementById('profileFullName');
  const emailInput = document.getElementById('profileEmail');

  const genderIcon = document.getElementById('profileGenderIcon');
  const previewName = document.getElementById('profilePreviewName');
  const previewEmail = document.getElementById('profilePreviewEmail');
  const genderText = document.getElementById('profileGenderText');
  const genderHint = document.querySelector('#profileView .gender-hint');

  const sidebarAvatar = document.getElementById('sidebarProfileAvatar');
  const sidebarName = document.getElementById('sidebarProfileName');
  const sidebarGender = document.getElementById('sidebarProfileGender');
  const topAvatar = document.getElementById('topProfileAvatar');

  function getGender() {
    if (male && male.checked) return 'Male';
    if (female && female.checked) return 'Female';
    return '';
  }

  function getIcon(gender) {
    if (gender === 'Male') return '👨';
    if (gender === 'Female') return '👩';
    return '👤';
  }

  function updateAppearance() {
    const gender = getGender();
    const icon = getIcon(gender);

    const name = nameInput?.value.trim() || 'Student';
    const email = emailInput?.value.trim() || 'Learning account';

    if (genderIcon) genderIcon.textContent = icon;
    if (previewName) previewName.textContent = name;
    if (previewEmail) previewEmail.textContent = email;

    if (genderText) {
      genderText.textContent = gender || 'Select your gender';
    }

    // Hide the instruction once the user has selected a gender.
    if (genderHint) {
      genderHint.style.display = gender ? 'none' : '';
    }

    if (sidebarAvatar) sidebarAvatar.textContent = icon;
    if (sidebarName) sidebarName.textContent = name;

    if (sidebarGender) {
      sidebarGender.textContent = gender || 'Learning account';
    }

    if (topAvatar) topAvatar.textContent = icon;
  }

  function restoreGender(genderFromServer) {
    let gender = '';

    if (genderFromServer === 'Male' ||
        genderFromServer === 'Female') {
      gender = genderFromServer;
      localStorage.setItem(STORAGE_KEY, gender);
    } else {
      // Browser storage is only a display fallback.
      // The server remains the source of truth.
      gender = localStorage.getItem(STORAGE_KEY) || '';
    }

    if (male) male.checked = gender === 'Male';
    if (female) female.checked = gender === 'Female';

    updateAppearance();
  }

  if (male) {
    male.addEventListener('change', function () {
      if (male.checked) updateAppearance();
    });
  }

  if (female) {
    female.addEventListener('change', function () {
      if (female.checked) updateAppearance();
    });
  }

  if (nameInput) {
    nameInput.addEventListener('input', updateAppearance);
  }

  if (emailInput) {
    emailInput.addEventListener('input', updateAppearance);
  }

  window.updateProfileAppearance = updateAppearance;
  window.restoreProfileGender = restoreGender;
  window.getSelectedProfileGender = getGender;

  restoreGender();
});
