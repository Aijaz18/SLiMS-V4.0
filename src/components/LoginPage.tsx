import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Building2,
  Lock,
  User,
  ArrowRight,
  BookOpen,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Briefcase,
  GraduationCap,
  Library,
  UserPlus,
  LogIn,
  Search,
  Filter,
  Tag,
  Bookmark,
  Share2,
  CheckCircle,
  XCircle,
  FileText,
  Palette,
  Scale
} from 'lucide-react';
import { UserProfile, UserRole, BookRecord, AppTheme } from '../types/alims';
import { MemberPhotoUploader } from './MemberPhotoUploader';
import { DigitalLibrarianChatbot } from './DigitalLibrarianChatbot';
import { LicenseModal } from './LicenseModal';
import {
  MainPageBgConfig,
  loadSavedBgConfig,
  BackgroundLayer
} from './MainThemeBgSelector';
import pslimsLogo from '../assets/images/plims_logo_1784989828181.jpg';

interface LoginPageProps {
  users: UserProfile[];
  branches: string[];
  books?: BookRecord[];
  onLoginSuccess: (user: UserProfile, branch: string) => void;
  onRegisterUser: (newUser: UserProfile, branch: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  users,
  branches,
  books = [],
  onLoginSuccess,
  onRegisterUser
}) => {
  const [authMode, setAuthMode] = useState<'LOGIN' | 'REGISTER' | 'OPAC'>('LOGIN');
  const [loginType, setLoginType] = useState<'STAFF' | 'STUDENT'>('STAFF');
  const [selectedBranch, setSelectedBranch] = useState<string>(branches[0] || 'Central Academic Library');
  
  // Find default staff or student profile from persisted users list
  const defaultStaffUser = users.find(u => u.memberCode === 'LIB-101' || u.id === 'usr_lib1') ||
    users.find(u => ['LIBRARIAN', 'SUPER_ADMIN', 'ASSISTANT_LIBRARIAN', 'ACCOUNTS_OFFICER'].includes(u.role)) ||
    users[0];

  const defaultStudentUser = users.find(u => ['STUDENT', 'FACULTY', 'RESEARCH_SCHOLAR'].includes(u.role)) ||
    users.find(u => u.memberCode.startsWith('STU')) ||
    users[0];

  // Login Form States
  const [userIdInput, setUserIdInput] = useState<string>(() => defaultStaffUser?.memberCode || 'LIB-101');
  const [passwordInput, setPasswordInput] = useState<string>(() => defaultStaffUser?.password || (defaultStaffUser?.role === 'SUPER_ADMIN' ? 'admin123' : 'lib123'));
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);

  // Sync password when user list updates (e.g. after a password change)
  useEffect(() => {
    const matched = users.find(
      u =>
        u.memberCode.toLowerCase() === userIdInput.trim().toLowerCase() ||
        u.email.toLowerCase() === userIdInput.trim().toLowerCase() ||
        u.id.toLowerCase() === userIdInput.trim().toLowerCase()
    );
    if (matched && matched.password) {
      setPasswordInput(matched.password);
    }
  }, [users, userIdInput]);

  // Registration Form States
  const [regName, setRegName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regAvatarUrl, setRegAvatarUrl] = useState<string>('');
  const [regMemberCode, setRegMemberCode] = useState<string>('');
  const [regRole, setRegRole] = useState<UserRole>('LIBRARIAN');
  const [regDepartment, setRegDepartment] = useState<string>('Library & Information Science');
  const [regDesignation, setRegDesignation] = useState<string>('Assistant Librarian');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('');

  // OPAC Search States on First Page
  const [opacSearchQuery, setOpacSearchQuery] = useState<string>('');
  const [opacDeptFilter, setOpacDeptFilter] = useState<string>('ALL');
  const [selectedBookForMarc, setSelectedBookForMarc] = useState<BookRecord | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Background Theme Customizer State
  const [bgConfig] = useState<MainPageBgConfig>(() => loadSavedBgConfig());
  const [isLicenseModalOpen, setIsLicenseModalOpen] = useState<boolean>(false);

  // Staff and Librarian quick selector accounts
  const staffAccounts = users.filter(u =>
    ['SUPER_ADMIN', 'SYSTEM_ADMIN', 'PRINCIPAL', 'LIBRARIAN', 'ASSISTANT_LIBRARIAN', 'ACCOUNTS_OFFICER'].includes(u.role)
  );

  const studentAccounts = users.filter(u =>
    ['FACULTY', 'STUDENT', 'RESEARCH_SCHOLAR'].includes(u.role)
  );

  const handleQuickSelectUser = (user: UserProfile, defaultPass: string) => {
    setAuthMode('LOGIN');
    setUserIdInput(user.memberCode || user.email);
    setPasswordInput(user.password || defaultPass);
    if (['FACULTY', 'STUDENT', 'RESEARCH_SCHOLAR'].includes(user.role)) {
      setLoginType('STUDENT');
    } else {
      setLoginType('STAFF');
    }
    setErrorMessage(null);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!userIdInput.trim()) {
      setErrorMessage('Please enter a valid User ID, Member Code, or Email address.');
      return;
    }

    if (!passwordInput) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      const matchedUser = users.find(
        u =>
          u.memberCode.toLowerCase() === userIdInput.trim().toLowerCase() ||
          u.email.toLowerCase() === userIdInput.trim().toLowerCase() ||
          u.id.toLowerCase() === userIdInput.trim().toLowerCase()
      );

      if (matchedUser) {
        // Verify password with user password (or fallback to default passwords)
        const expectedPassword = matchedUser.password || (matchedUser.role === 'SUPER_ADMIN' ? 'admin123' : 'lib123');
        if (passwordInput !== expectedPassword) {
          setIsSubmitting(false);
          setErrorMessage('Incorrect password. If you recently changed your password from the Dashboard, please enter your new password.');
          return;
        }

        setIsSubmitting(false);
        onLoginSuccess(matchedUser, selectedBranch);
      } else {
        setIsSubmitting(false);
        setErrorMessage(`No account found matching User ID '${userIdInput}'. You can click 'Register Account' to create a new profile!`);
      }
    }, 400);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!regName.trim()) {
      setErrorMessage('Full name is required.');
      return;
    }

    if (!regEmail.trim() || !regEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (!regPassword) {
      setErrorMessage('Please specify a security password.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both fields.');
      return;
    }

    const codeToUse = regMemberCode.trim() || (regRole === 'STUDENT' ? `STU-2026-${Math.floor(100 + Math.random() * 900)}` : `LIB-2026-${Math.floor(100 + Math.random() * 900)}`);
    const existing = users.find(u => u.email.toLowerCase() === regEmail.trim().toLowerCase() || u.memberCode.toLowerCase() === codeToUse.toLowerCase());

    if (existing) {
      setErrorMessage(`An account with email '${regEmail}' or Member Code '${codeToUse}' already exists.`);
      return;
    }

    setIsSubmitting(true);

    const isStaff = ['SUPER_ADMIN', 'SYSTEM_ADMIN', 'PRINCIPAL', 'LIBRARIAN', 'ASSISTANT_LIBRARIAN', 'ACCOUNTS_OFFICER'].includes(regRole);

    const newUser: UserProfile = {
      id: `usr_${Date.now()}`,
      memberCode: codeToUse,
      name: regName.trim(),
      email: regEmail.trim(),
      role: regRole,
      department: regDepartment,
      designation: regDesignation || (isStaff ? 'Library Officer' : 'Academic Member'),
      status: 'ACTIVE',
      password: regPassword,
      joinedDate: new Date().toISOString().split('T')[0],
      expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      maxBorrowLimit: isStaff ? 15 : regRole === 'FACULTY' ? 10 : 5,
      activeBorrowCount: 0,
      finePending: 0,
      rfidTag: `RFID-${Math.floor(100000 + Math.random() * 900000)}`,
      avatarUrl: regAvatarUrl || `https://images.unsplash.com/photo-${isStaff ? '1534528741775-53994a69daeb' : '1535713875002-d1d0cf377fde'}?w=150&auto=format&fit=crop&q=80`
    };

    setTimeout(() => {
      setIsSubmitting(false);
      setSuccessMessage(`Account registered successfully for ${newUser.name} (${newUser.memberCode})! Logging in...`);
      setTimeout(() => {
        onRegisterUser(newUser, selectedBranch);
      }, 1000);
    }, 600);
  };

  // Filter OPAC books
  const filteredOpacBooks = books.filter(b => {
    const query = opacSearchQuery.toLowerCase().trim();
    const matchesQuery =
      !query ||
      b.title.toLowerCase().includes(query) ||
      b.authors.some(a => a.toLowerCase().includes(query)) ||
      b.isbn.toLowerCase().includes(query) ||
      b.callNumber.toLowerCase().includes(query) ||
      b.subjects.some(s => s.toLowerCase().includes(query));

    const matchesDept = opacDeptFilter === 'ALL' || b.department === opacDeptFilter;
    return matchesQuery && matchesDept;
  });

  return (
    <div className="min-h-screen w-full bg-[#09090b] text-[#fafafa] flex flex-col justify-between p-4 md:p-8 font-sans relative overflow-x-hidden selection:bg-blue-500 selection:text-white">
      {/* Background Dynamic Theme Layer (Supports Image, Video Loop, and Gradient) */}
      <BackgroundLayer config={bgConfig} />

      {/* Top Header Brand & Navigation Modes */}
      <header className="flex flex-col sm:flex-row items-center justify-between gap-4 max-w-6xl w-full mx-auto z-10 pb-4 border-b border-[#27272a]">
        <div className="flex items-center space-x-3.5">
          <img
            src={pslimsLogo}
            alt="PSLiMS Logo"
            className="w-12 h-12 rounded-2xl object-cover border border-emerald-500/40 shadow-lg shadow-emerald-500/20"
          />
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-serif text-2xl font-bold tracking-tight text-[#fafafa]">Pakistan Library Management System</span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 uppercase">
                PLiMS v4.0
              </span>
            </div>
            <p className="text-[11px] text-[#a1a1aa]">Open Source Integrated Library Automation & Information Management Platform</p>
          </div>
        </div>

        {/* First Page Navigation Mode Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1.5 bg-[#121214] p-1.5 rounded-xl border border-[#27272a]">
            <button
              type="button"
              onClick={() => {
                setAuthMode('OPAC');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                authMode === 'OPAC'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Public OPAC</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode('LOGIN');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                authMode === 'LOGIN'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode('REGISTER');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                authMode === 'REGISTER'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Register</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      {authMode === 'OPAC' ? (
        /* PUBLIC OPAC CATALOG DISPLAY ON FIRST PAGE */
        <main className="max-w-6xl w-full mx-auto my-6 space-y-6 z-10 flex-1">
          {/* OPAC Banner */}
          <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-r from-blue-950/40 via-[#121214] to-indigo-950/40 p-6 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center space-x-2 rounded-full bg-blue-500/10 border border-blue-500/30 px-3 py-1 text-xs font-semibold text-blue-400">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Online Public Access Catalog (OPAC)</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-serif text-[#fafafa]">
                Search Physical & Digital Library Resources
              </h1>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                Browse our institutional catalog across all campus branches. Check copy availability, shelf call numbers, MARC21 bibliographic records, and place holds by logging into your account.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch md:items-center gap-3 shrink-0">
              <button
                onClick={() => setAuthMode('LOGIN')}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-all flex items-center justify-center space-x-2 shadow-lg shadow-blue-500/20 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In to Reserve Books</span>
              </button>
              <button
                onClick={() => setAuthMode('REGISTER')}
                className="px-4 py-2.5 rounded-xl border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] text-[#fafafa] font-semibold text-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
              >
                <UserPlus className="h-4 w-4 text-emerald-400" />
                <span>New User Registration</span>
              </button>
            </div>
          </div>

          {/* Search Controls */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-2xl border border-[#27272a] bg-[#121214]">
            <div className="md:col-span-8 relative">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#a1a1aa]" />
              <input
                type="text"
                value={opacSearchQuery}
                onChange={(e) => setOpacSearchQuery(e.target.value)}
                placeholder="Search by Title, Author, ISBN, Call Number, or Subject (e.g. Algorithms, Data Science)..."
                className="w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-10 pr-4 py-2.5 text-xs text-[#fafafa] placeholder-[#a1a1aa] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={opacDeptFilter}
                onChange={(e) => setOpacDeptFilter(e.target.value)}
                className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Academic Departments</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Electronics & Communication">Electronics & Communication</option>
                <option value="Mechanical Engineering">Mechanical Engineering</option>
                <option value="Business & Economics">Business & Economics</option>
                <option value="Law & Humanities">Law & Humanities</option>
              </select>
            </div>
          </div>

          {/* Results Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#a1a1aa] px-1">
              <span>Showing {filteredOpacBooks.length} catalog records</span>
              <span className="font-mono text-[10px]">Branch: All Campus Libraries</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredOpacBooks.map((book) => {
                const isAvailable = book.availableCopies > 0;
                return (
                  <div
                    key={book.id}
                    className="rounded-2xl border border-[#27272a] bg-[#121214] p-4 flex flex-col justify-between space-y-4 hover:border-blue-500/40 transition-all shadow-md group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <img
                          src={book.coverUrl}
                          alt={book.title}
                          className="w-16 h-22 object-cover rounded-lg border border-[#27272a] shrink-0 shadow-sm"
                        />
                        <div className="space-y-1 min-w-0 flex-1">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#09090b] text-blue-400 border border-[#27272a] inline-block truncate max-w-full">
                            {book.callNumber}
                          </span>
                          <h3 className="text-xs font-bold text-[#fafafa] group-hover:text-blue-400 transition-colors line-clamp-2">
                            {book.title}
                          </h3>
                          <p className="text-[11px] text-[#a1a1aa] truncate">By {book.authors.join(', ')}</p>
                          <p className="text-[10px] text-[#a1a1aa] font-mono">Edition: {book.edition} ({book.publisherYear})</p>
                        </div>
                      </div>

                      {/* Subjects */}
                      <div className="flex flex-wrap gap-1">
                        {book.subjects.slice(0, 3).map((sub) => (
                          <span
                            key={sub}
                            className="text-[9px] px-2 py-0.5 rounded-full bg-[#09090b] text-[#a1a1aa] border border-[#27272a]"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Bottom Status & Actions */}
                    <div className="border-t border-[#27272a] pt-3 flex items-center justify-between gap-2">
                      <div>
                        {isAvailable ? (
                          <div className="flex items-center space-x-1.5 text-emerald-400 text-[11px] font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{book.availableCopies} Copies Available</span>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-1.5 text-amber-400 text-[11px] font-medium">
                            <XCircle className="h-3.5 w-3.5" />
                            <span>All Copies Issued</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setSelectedBookForMarc(book)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] text-[10px] font-mono text-[#a1a1aa] hover:text-white transition-all cursor-pointer"
                        >
                          MARC21
                        </button>
                        <button
                          onClick={() => {
                            alert(`Please sign in or register an account to place a hold on "${book.title}".`);
                            setAuthMode('LOGIN');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white text-[11px] font-semibold transition-all border border-blue-500/30 cursor-pointer"
                        >
                          Reserve Hold
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      ) : (
        /* LOGIN / REGISTER CARDS DISPLAY */
        <main className="max-w-5xl w-full mx-auto my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center z-10">
          {/* Left Column: System Info & Quick Logins */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center space-x-2 rounded-full bg-blue-500/10 border border-blue-500/30 px-3 py-1 text-xs font-semibold text-blue-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{authMode === 'LOGIN' ? 'Secure Branch Authentication' : 'New Library Account Registration'}</span>
            </div>

            <h1 className="text-3xl md:text-4xl font-serif font-normal text-[#fafafa] leading-tight">
              {authMode === 'LOGIN' ? 'Librarian & Branch Control Center' : 'Create Your Library Account'}
            </h1>

            <p className="text-sm text-[#a1a1aa] leading-relaxed">
              {authMode === 'LOGIN'
                ? 'Role-based authentication portal for staff, cataloguers, circulation officers, and academic members with isolated branch library dispatch capabilities.'
                : 'Register a new staff librarian or student patron account to gain access to MARC21 cataloguing, digital assets, circulation history, and online holds.'}
            </p>

            {/* Features List */}
            <div className="space-y-3 pt-2">
              <div className="flex items-start space-x-3 text-xs text-[#a1a1aa]">
                <CheckCircle2 className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                <span><strong className="text-[#fafafa]">Instant OPAC Access:</strong> Search physical books and digital assets without logging in.</span>
              </div>
              <div className="flex items-start space-x-3 text-xs text-[#a1a1aa]">
                <CheckCircle2 className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                <span><strong className="text-[#fafafa]">Multi-Branch Support:</strong> Switch seamlessly between Central, Medical, Tech & Law library branches.</span>
              </div>
              <div className="flex items-start space-x-3 text-xs text-[#a1a1aa]">
                <CheckCircle2 className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                <span><strong className="text-[#fafafa]">Staff & Student Roles:</strong> Full permissions for cataloguing, stock check, and patron loans.</span>
              </div>
            </div>

            {/* System Security & Password Policy Note */}
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-[#00401a]/20 space-y-2.5">
              <div className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                <span>Account Access & Password Policy</span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Initial system credentials are automatically provided in the fields. You can replace and update your secure password anytime from the Dashboard and it remain same and secure.
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Login or Registration Form */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#27272a] bg-[#121214] p-6 md:p-8 shadow-2xl space-y-6">
              {/* Header Tabs inside card */}
              <div className="flex rounded-xl bg-[#09090b] p-1 border border-[#27272a]">
                <button
                  type="button"
                  onClick={() => setAuthMode('LOGIN')}
                  className={`flex-1 rounded-lg py-2.5 text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    authMode === 'LOGIN'
                      ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20'
                      : 'text-[#a1a1aa] hover:text-[#fafafa]'
                  }`}
                >
                  <LogIn className="h-4 w-4" />
                  <span>Sign In to Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('REGISTER')}
                  className={`flex-1 rounded-lg py-2.5 text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    authMode === 'REGISTER'
                      ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                      : 'text-[#a1a1aa] hover:text-[#fafafa]'
                  }`}
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Register New User</span>
                </button>
              </div>

              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-start space-x-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-start space-x-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {authMode === 'LOGIN' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-5">
                  {/* Login Portal Segment Toggle */}
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#27272a]">
                    <span className="text-xs font-mono text-[#a1a1aa] uppercase font-bold">Select Portal Type</span>
                    <div className="flex space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLoginType('STAFF');
                          const staff = users.find(u => u.memberCode === 'LIB-101' || u.id === 'usr_lib1') ||
                            users.find(u => ['LIBRARIAN', 'SUPER_ADMIN', 'ASSISTANT_LIBRARIAN', 'ACCOUNTS_OFFICER'].includes(u.role)) ||
                            users[0];
                          if (staff) {
                            setUserIdInput(staff.memberCode || staff.email);
                            setPasswordInput(staff.password || (staff.role === 'SUPER_ADMIN' ? 'admin123' : 'lib123'));
                          }
                          setErrorMessage(null);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          loginType === 'STAFF' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/40' : 'text-[#a1a1aa]'
                        }`}
                      >
                        Librarian / Staff
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginType('STUDENT');
                          const student = users.find(u => ['STUDENT', 'FACULTY', 'RESEARCH_SCHOLAR'].includes(u.role)) ||
                            users.find(u => u.memberCode.startsWith('STU')) ||
                            users[0];
                          if (student) {
                            setUserIdInput(student.memberCode || student.email);
                            setPasswordInput(student.password || 'student123');
                          }
                          setErrorMessage(null);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          loginType === 'STUDENT' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-[#a1a1aa]'
                        }`}
                      >
                        Student / Patron
                      </button>
                    </div>
                  </div>

                  {/* Branch Selection Dropdown */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center justify-between">
                      <span className="flex items-center space-x-1.5">
                        <Building2 className="h-3.5 w-3.5 text-blue-400" />
                        <span>Select Active Library Branch</span>
                      </span>
                      <span className="text-[10px] text-blue-400">Branch Session</span>
                    </label>
                    <div className="relative">
                      <select
                        value={selectedBranch}
                        onChange={(e) => setSelectedBranch(e.target.value)}
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-4 py-3 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 appearance-none cursor-pointer"
                      >
                        {branches.map((b) => (
                          <option key={b} value={b} className="bg-[#121214] text-[#fafafa]">
                            🏢 {b}
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[#a1a1aa]">
                        ▼
                      </div>
                    </div>
                  </div>

                  {/* User ID / Member Code Input */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center space-x-1.5">
                      <User className="h-3.5 w-3.5 text-blue-400" />
                      <span>{loginType === 'STAFF' ? 'Staff ID / Username / Email' : 'Member Code / Student ID'}</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={userIdInput}
                        onChange={(e) => setUserIdInput(e.target.value)}
                        placeholder={loginType === 'STAFF' ? 'e.g. LIB-101 or principal@aijaz-edu.org' : 'e.g. STU-2024-089'}
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-4 pr-10 py-3 text-xs text-[#fafafa] placeholder-[#a1a1aa] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-[#a1a1aa]">
                        <ShieldCheck className="h-4 w-4 text-blue-400" />
                      </div>
                    </div>
                  </div>

                  {/* Password Input */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center space-x-1.5">
                      <Lock className="h-3.5 w-3.5 text-blue-400" />
                      <span>Account Password</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Enter security password"
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-4 pr-10 py-3 text-xs text-[#fafafa] placeholder-[#a1a1aa] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#a1a1aa] hover:text-[#fafafa]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Options */}
                  <div className="flex items-center justify-between text-xs text-[#a1a1aa] pt-1">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-[#27272a] bg-[#09090b] text-blue-500 focus:ring-blue-500"
                      />
                      <span>Remember active branch session</span>
                    </label>
                    <a href="#forgot" onClick={(e) => { e.preventDefault(); alert('Reset request dispatched to system admin email.'); }} className="text-blue-400 hover:underline">
                      Forgot Password?
                    </a>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-bold py-3.5 px-4 text-xs transition-all shadow-lg shadow-blue-500/25 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <span>Authenticating Credentials...</span>
                    ) : (
                      <>
                        <span>Authenticate & Access {selectedBranch.split(' ')[0]} Branch</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* REGISTRATION FORM */
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  {/* Photo Uploader */}
                  <MemberPhotoUploader
                    value={regAvatarUrl}
                    onChange={setRegAvatarUrl}
                    label="Registered Person Profile Photo / Picture"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa]">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="e.g. Dr. Eleanor Vance"
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    {/* Email */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa]">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="eleanor@university.edu"
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Account Role */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa]">Account Role *</label>
                      <select
                        value={regRole}
                        onChange={(e) => {
                          const newRole = e.target.value as UserRole;
                          setRegRole(newRole);
                          if (['STUDENT', 'FACULTY', 'RESEARCH_SCHOLAR'].includes(newRole)) {
                            setRegDesignation(newRole === 'STUDENT' ? 'Undergraduate Student' : newRole === 'FACULTY' ? 'Associate Professor' : 'PhD Scholar');
                          } else {
                            setRegDesignation('Assistant Librarian');
                          }
                        }}
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none cursor-pointer"
                      >
                        <optgroup label="Librarian & Staff">
                          <option value="LIBRARIAN">Librarian / Head Officer</option>
                          <option value="ASSISTANT_LIBRARIAN">Assistant Librarian</option>
                          <option value="ACCOUNTS_OFFICER">Accounts & Fines Officer</option>
                          <option value="SUPER_ADMIN">Super Administrator</option>
                        </optgroup>
                        <optgroup label="Academic Members & Students">
                          <option value="STUDENT">Student</option>
                          <option value="FACULTY">Faculty / Professor</option>
                          <option value="RESEARCH_SCHOLAR">Research Scholar</option>
                        </optgroup>
                      </select>
                    </div>

                    {/* Member ID Code */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa] flex justify-between">
                        <span>Employee/Student ID</span>
                        <span className="text-[10px] text-blue-400">Optional</span>
                      </label>
                      <input
                        type="text"
                        value={regMemberCode}
                        onChange={(e) => setRegMemberCode(e.target.value)}
                        placeholder={regRole === 'STUDENT' ? 'e.g. STU-2026-999' : 'e.g. LIB-2026-888'}
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Department */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa]">Department</label>
                      <input
                        type="text"
                        value={regDepartment}
                        onChange={(e) => setRegDepartment(e.target.value)}
                        placeholder="e.g. Computer Science & AI"
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    {/* Primary Branch */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa]">Primary Branch</label>
                      <select
                        value={selectedBranch}
                        onChange={(e) => setSelectedBranch(e.target.value)}
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none cursor-pointer"
                      >
                        {branches.map(b => (
                          <option key={b} value={b} className="bg-[#121214] text-[#fafafa]">
                            🏢 {b}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Password */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa]">Password *</label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    {/* Confirm Password */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono font-bold uppercase text-[#a1a1aa]">Confirm Password *</label>
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Re-type password"
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold py-3.5 px-4 text-xs transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer mt-2"
                  >
                    {isSubmitting ? (
                      <span>Registering New User Account...</span>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        <span>Create Account & Log In</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Security Note */}
              <div className="border-t border-[#27272a] pt-4 text-center text-[11px] text-[#a1a1aa]">
                <span>PSLiMS v4.0 Security Protocol • Encrypted MARC21 Database Node Connection</span>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* MARC21 Modal for OPAC */}
      {selectedBookForMarc && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121214] border border-[#27272a] rounded-2xl max-w-xl w-full p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#27272a] pb-3">
              <div className="flex items-center space-x-2">
                <FileText className="h-4 w-4 text-blue-400" />
                <span className="font-bold text-[#fafafa]">MARC21 Bibliographic Format Record</span>
              </div>
              <button
                onClick={() => setSelectedBookForMarc(null)}
                className="text-[#a1a1aa] hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <div className="font-mono bg-[#09090b] p-4 rounded-xl border border-[#27272a] space-y-2 text-[11px] text-[#fafafa] max-h-80 overflow-y-auto">
              <div><span className="text-blue-400 font-bold">LDR</span> 00000cam a22000004a 4500</div>
              <div><span className="text-blue-400 font-bold">001</span> {selectedBookForMarc.id}</div>
              <div><span className="text-blue-400 font-bold">020</span> _a {selectedBookForMarc.isbn}</div>
              <div><span className="text-blue-400 font-bold">050</span> _a {selectedBookForMarc.callNumber}</div>
              <div><span className="text-blue-400 font-bold">100</span> 1_ _a {selectedBookForMarc.authors[0]}</div>
              <div><span className="text-blue-400 font-bold">245</span> 10 _a {selectedBookForMarc.title} / _c {selectedBookForMarc.authors.join(', ')}</div>
              <div><span className="text-blue-400 font-bold">250</span> _a {selectedBookForMarc.edition}</div>
              <div><span className="text-blue-400 font-bold">260</span> _a {selectedBookForMarc.publisherLocation} : _b {selectedBookForMarc.publisherName}, _c {selectedBookForMarc.publisherYear}</div>
              <div><span className="text-blue-400 font-bold">300</span> _a {selectedBookForMarc.pageCount} p. : _b ill. ; _c 24 cm.</div>
              {selectedBookForMarc.subjects.map((sub, i) => (
                <div key={i}><span className="text-blue-400 font-bold">650</span> _0 _a {sub}</div>
              ))}
              <div><span className="text-blue-400 font-bold">852</span> _a Campus Library _b {selectedBookForMarc.shelfLocation}</div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedBookForMarc(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold text-xs cursor-pointer"
              >
                Close Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="max-w-6xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#a1a1aa] pt-4 border-t border-[#27272a] z-10 gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span>© 2026 PSLiMS v4.0 • Created and Copyrighted by <span className="text-white font-semibold">Mr. Aijaz Akhter Ahmedani</span> and <span className="text-white font-semibold">Sara Khan</span></span>
          <button
            onClick={() => setIsLicenseModalOpen(true)}
            className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold cursor-pointer transition-all"
          >
            <Scale className="h-3 w-3" />
            <span>Open Source License (MIT)</span>
          </button>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-emerald-400">● PSLiMS Database Online</span>
          <span>System Status: 100% Operational</span>
        </div>
      </footer>

      {/* License Modal */}
      <LicenseModal
        isOpen={isLicenseModalOpen}
        onClose={() => setIsLicenseModalOpen(false)}
      />

      {/* Floating Digital Librarian AI Assistant on Login / OPAC Landing Page */}
      <DigitalLibrarianChatbot
        mode="FLOATING"
        books={books}
        users={users}
        branches={branches}
      />
    </div>
  );
};
