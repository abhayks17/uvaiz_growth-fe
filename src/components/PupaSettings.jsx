import React, { useState } from 'react';
import {
  User,
  Key,
  Bell,
  Palette,
  HelpCircle,
  Shield,
  LogOut,
  Camera,
  CheckCircle2,
  AlertCircle,
  Moon,
  Sun,
  ChevronDown,
  ChevronUp,
  Save,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';

const FAQS = [
  {
    q: 'How are Growth XP points calculated?',
    a: 'You earn 50 XP for each completed sprint task, 25 XP per day of your active sprint streak, plus bonus XP (200-300 XP) upon completing each Wheel of Life evaluation (Pre, Mid, Post).',
  },
  {
    q: 'How does the Wheel of Life comparison work?',
    a: 'Your baseline self-assessment (Pre) is scored across 8 key life dimensions. As you progress, the Mid and Post evaluations measure tangible growth deltas, visualized in both the Radar and Progression Trajectory charts.',
  },
  {
    q: 'How is our Squad Collective Progress measured?',
    a: 'Collective progress reflects the percentage of active sprint challenge tasks submitted across all members in your squad / sub-group.',
  },
  {
    q: 'Can other team members outside my tier see my scores?',
    a: 'No. Social feed milestones and leaderboards are organized strictly within your tier (e.g. Team Leads, Managers) to foster relevant, safe, and peer-aligned collaboration.',
  },
];

export default function PupaSettings({
  employee,
  onLogout,
  onProfileUpdated,
}) {
  // Profile edit state
  const [firstName, setFirstName] = useState(employee?.firstName || '');
  const [lastName, setLastName] = useState(employee?.lastName || '');
  const [phone, setPhone] = useState(employee?.phone || '');
  const [avatarPreview, setAvatarPreview] = useState(employee?.avatar || null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  // Password change state
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [passMsg, setPassMsg] = useState({ type: '', text: '' });

  // Notification toggles
  const [notifyStreak, setNotifyStreak] = useState(true);
  const [notifySquad, setNotifySquad] = useState(true);
  const [notifyEval, setNotifyEval] = useState(true);

  // FAQ accordion state
  const [openFaq, setOpenFaq] = useState(null);

  const handleAvatarFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        setProfileMsg({ type: 'error', text: 'Image file must be under 15MB' });
        return;
      }
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
      setProfileMsg({ type: '', text: '' });
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ type: '', text: '' });

    try {
      const formData = new FormData();
      formData.append('firstName', firstName.trim());
      formData.append('lastName', lastName.trim());
      formData.append('phone', phone.trim());
      if (avatarFile) {
        formData.append('avatarFile', avatarFile);
      }

      const res = await pupaApi.updateProfile(formData);
      if (res.data?.success) {
        setProfileMsg({ type: 'success', text: 'Profile and avatar updated successfully!' });
        if (onProfileUpdated) onProfileUpdated(res.data.employee);
      }
    } catch (err) {
      console.error('Save profile error:', err);
      setProfileMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setPassMsg({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setChangingPass(true);
    setPassMsg({ type: '', text: '' });

    try {
      const res = await pupaApi.changeEmployeeSelfPassword({
        currentPassword,
        newPassword,
      });
      if (res.data?.success) {
        setPassMsg({ type: 'success', text: 'Password changed successfully!' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => setShowPasswordSection(false), 1500);
      }
    } catch (err) {
      console.error('Password change error:', err);
      setPassMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update password.',
      });
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="pupa-settings-panel">
      {/* ── Section 1: ACCOUNT ── */}
      <div className="pupa-card pupa-settings-card">
        <div className="pupa-card-header">
          <div className="pupa-card-title-group">
            <User size={22} color="#059669" />
            <div>
              <h3>Account Profile &amp; Avatar</h3>
              <p>Manage your employee profile image, personal info, and credentials</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="pupa-settings-form">
          {/* Avatar Upload Container */}
          <div className="pupa-avatar-uploader-row">
            <div className="pupa-settings-avatar-preview">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar" className="pupa-settings-avatar-img" />
              ) : (
                <div className="pupa-settings-avatar-placeholder">
                  {firstName.charAt(0) || 'U'}
                </div>
              )}
              <label className="pupa-avatar-camera-overlay" title="Upload new photo">
                <Camera size={18} color="#ffffff" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileSelect}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            <div className="pupa-avatar-uploader-info">
              <h4>Profile Picture</h4>
              <p>Upload a clear professional photo. JPG, PNG or WEBP up to 15MB.</p>
              <label className="pupa-change-photo-btn">
                <span>Select New Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileSelect}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          <div className="pupa-form-grid-2">
            <div className="pupa-form-group">
              <label>First Name</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="pupa-input"
              />
            </div>

            <div className="pupa-form-group">
              <label>Last Name</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="pupa-input"
              />
            </div>
          </div>

          <div className="pupa-form-grid-2">
            <div className="pupa-form-group">
              <label>Work Email (Read-Only)</label>
              <input
                type="email"
                disabled
                value={employee?.email || ''}
                className="pupa-input disabled"
              />
            </div>

            <div className="pupa-form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="pupa-input"
                placeholder="+91 98765 43210"
              />
            </div>
          </div>


          {profileMsg.text && (
            <div className={`pupa-msg-banner ${profileMsg.type}`}>
              {profileMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <div className="pupa-form-submit-row">
            <button
              type="submit"
              disabled={savingProfile}
              className="pupa-btn-primary"
            >
              <Save size={16} />
              <span>{savingProfile ? 'Saving Changes…' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>

        {/* Change Password Collapsible Section */}
        <div className="pupa-sub-section">
          <div
            className="pupa-sub-section-header"
            onClick={() => setShowPasswordSection(!showPasswordSection)}
          >
            <div className="pupa-flex-center-gap">
              <Key size={18} color="#059669" />
              <h4>Change Account Password</h4>
            </div>
            {showPasswordSection ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>

          {showPasswordSection && (
            <form onSubmit={handleChangePassword} className="pupa-password-form">
              <div className="pupa-form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="pupa-input"
                />
              </div>

              <div className="pupa-form-grid-2">
                <div className="pupa-form-group">
                  <label>New Password (min 6 characters)</label>
                  <input
                    type="password"
                    required
                    placeholder="New password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pupa-input"
                  />
                </div>
                <div className="pupa-form-group">
                  <label>Confirm New Password</label>
                  <input
                    type="password"
                    required
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pupa-input"
                  />
                </div>
              </div>

              {passMsg.text && (
                <div className={`pupa-msg-banner ${passMsg.type}`}>
                  {passMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{passMsg.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={changingPass}
                className="pupa-btn-secondary"
              >
                {changingPass ? 'Updating Password…' : 'Update Password'}
              </button>
            </form>
          )}
        </div>


      </div>

      {/* ── Section 3: SUPPORT & ABOUT ── */}
      <div className="pupa-card pupa-settings-card">
        <div className="pupa-card-header">
          <div className="pupa-card-title-group">

          </div>
        </div>

        {/* Accordion */}


        {/* Sign Out Button */}
        <div className="pupa-logout-area">
          <button
            type="button"
            className="pupa-logout-full-btn"
            onClick={onLogout}
          >
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
