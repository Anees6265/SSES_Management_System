/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react/prop-types */
import { useState, useEffect, useRef } from "react";
import { useUpdateUserMutation, useChangeUserPasswordMutation } from "../../../redux/api/authApi";
import { toast } from "react-toastify";
import profileImg from "../../../assets/images/profile-img.png";
import { FiCamera, FiCheck, FiLock, FiEye, FiEyeOff, FiChevronDown, FiChevronUp, FiKey, FiTrash2, FiShield, FiX } from "react-icons/fi";
import { createPortal } from "react-dom";
import { IoSparkles } from "react-icons/io5";
import { API_BASE_URL } from "../../../config/apiConfig";
import AvatarPickerModal from "../avatar/AvatarPickerModal";
import SecuritySettings from "../twoFactor/SecuritySettings";

const SettingsDrawerContent = ({ user, saveButtonRef }) => {
    const isGlobalAdmin = ['superadmin', 'admin'].includes(user?.role?.toLowerCase());
    const [formData, setFormData] = useState({
        name: user?.name || "",
        position: user?.position || "",
        role: user?.role || "",
        department: isGlobalAdmin ? "SSISM" : (user?.department || ""),
        isActive: user?.isActive ?? true,
    });
    const [previewUrl, setPreviewUrl] = useState("");
    const [profileImageBase64, setProfileImageBase64] = useState("");
    const [showAvatarModal, setShowAvatarModal] = useState(false);
    const fileInputRef = useRef(null);

    const [updateUser, { isLoading }] = useUpdateUserMutation();

    // Password Change State
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showCurrentPass, setShowCurrentPass] = useState(false);
    const [showNewPass, setShowNewPass] = useState(false);
    const [showConfirmPass, setShowConfirmPass] = useState(false);
    const [showSecurityModal, setShowSecurityModal] = useState(false);
    const [changeUserPassword, { isLoading: isChangingPassword }] = useChangeUserPasswordMutation();

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        if (!currentPassword) {
            toast.error("Please enter your current password");
            return;
        }
        if (!newPassword) {
            toast.error("Please enter your new password");
            return;
        }
        if (newPassword.length < 6) {
            toast.error("New password must be at least 6 characters long");
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error("New passwords do not match");
            return;
        }

        try {
            const res = await changeUserPassword({
                currentPassword,
                newPassword,
                confirmPassword,
            }).unwrap();
            toast.success(res?.message || "Password changed successfully!");
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setShowPasswordSection(false);
        } catch (err) {
            console.error("Change password error:", err);
            toast.error(err?.data?.message || err?.message || "Failed to change password");
        }
    };

    // Face recognition disabled
    // useEffect(() => {
    //     checkFaceRegistration();
    // }, []);

    // const checkFaceRegistration = async () => {
    //     try {
    //         const response = await fetch(`${import.meta.env.VITE_API_URL.replace('/api', '')}/api/face-auth/check-face/${user?.email}`);
    //         const data = await response.json();
    //         if (data.success) {
    //             setHasFaceRegistered(data.hasFaceRegistered);
    //         }
    //     } catch (error) {
    //         console.error('Error checking face registration:', error);
    //     }
    // };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("Please select a valid image file");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error("Image size should be less than 5MB");
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            setPreviewUrl(event.target.result);
            setProfileImageBase64(event.target.result);
        };
        reader.onerror = () => {
            toast.error("Error reading file");
        };
        reader.readAsDataURL(file);
    };

    const triggerImageUpload = () => {
        fileInputRef.current?.click();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const resolvedDept = isGlobalAdmin ? "SSISM" : formData.department;
        const updatedData = {
            ...(formData.name && { name: formData.name }),
            ...(formData.position && { position: formData.position }),
            ...(formData.role && { role: formData.role }),
            department: resolvedDept,
            ...(typeof formData.isActive === "boolean" && { isActive: formData.isActive }),
            ...(profileImageBase64 !== "" ? { profileImage: profileImageBase64 } : (previewUrl === "" && user?.profileImage ? { profileImage: "" } : {})),
            updatedAt: new Date(),
        };

        try {
            const response = await updateUser({
                id: user.id || user._id,
                data: updatedData,
            }).unwrap();

            toast.success("Profile updated successfully!");
            localStorage.setItem("user", JSON.stringify(response.user));
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } catch (error) {
            toast.error(error?.data?.message || "Failed to update profile");
        }
    };

    return (
        <>
            {/* Compact Profile Header */}
            <div className="-mx-6 -mt-6 mb-4 px-5 py-4 flex items-center gap-4 border-b border-gray-100 bg-white">
                {/* Avatar Container */}
                <div 
                    onClick={() => setShowAvatarModal(true)}
                    className="relative cursor-pointer group/avatar rounded-full shrink-0"
                    title="Click to choose an avatar or upload photo"
                >
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-orange-400 shadow-sm ring-2 ring-orange-500/10 group-hover/avatar:ring-orange-500/30 transition-all duration-200">
                        <img
                            src={previewUrl || user?.profileImage || user?.avatar || profileImg}
                            alt="Profile"
                            className="w-full h-full object-cover"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowAvatarModal(true);
                        }}
                        className="absolute -bottom-0.5 -right-0.5 bg-orange-500 hover:bg-orange-600 text-white p-1.5 rounded-full shadow-sm transition cursor-pointer"
                        title="Choose avatar or photo"
                    >
                        <IoSparkles className="w-3 h-3" />
                    </button>
                </div>

                <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-gray-900 truncate">{user?.name || "User"}</p>
                    <p className="text-xs text-gray-500 truncate mb-2">{user?.email}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            onClick={triggerImageUpload}
                            className="px-2.5 py-1 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition flex items-center gap-1 cursor-pointer"
                        >
                            <FiCamera size={12} className="text-slate-500" />
                            <span>Upload Photo</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowAvatarModal(true)}
                            className="px-2.5 py-1 text-[11px] font-bold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition flex items-center gap-1 cursor-pointer"
                        >
                            <IoSparkles size={12} className="text-orange-500" />
                            <span>Choose Avatar</span>
                        </button>

                        {(previewUrl || user?.profileImage) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setPreviewUrl("");
                                    setProfileImageBase64("");
                                    toast.info("Photo reset. Click Save to apply.");
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="Reset / Remove Photo"
                            >
                                <FiTrash2 size={13} />
                            </button>
                        )}
                    </div>
                    {previewUrl && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <FiCheck className="w-3 h-3 text-emerald-600" />
                            <span>New image selected</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3">
                {/* Hidden submit button */}
                <button type="submit" ref={saveButtonRef} className="hidden" />
                
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageChange}
                    accept="image/*"
                    className="hidden"
                />
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative">
                        <input
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder=" "
                            className="peer h-10 w-full border border-gray-300 px-3 rounded-lg text-sm focus:outline-none focus:border-orange-500 transition-all duration-200"
                        />
                        <label className={`absolute left-3 bg-white px-1 transition-all duration-200 pointer-events-none ${formData.name ? 'text-[11px] -top-2 text-gray-600 font-medium' : 'text-xs text-gray-500 top-2.5'}`}>
                            Name
                        </label>
                    </div>
                    <div className="relative">
                        <input
                            type="text"
                            name="position"
                            value={formData.position}
                            onChange={handleChange}
                            placeholder=" "
                            className="peer h-10 w-full border border-gray-300 px-3 rounded-lg text-sm focus:outline-none focus:border-orange-500 transition-all duration-200"
                        />
                        <label className={`absolute left-3 bg-white px-1 transition-all duration-200 pointer-events-none ${formData.position ? 'text-[11px] -top-2 text-gray-600 font-medium' : 'text-xs text-gray-500 top-2.5'}`}>
                            Position
                        </label>
                    </div>
                    <div className="relative">
                        <input
                            type="text"
                            name="role"
                            value={formData.role}
                            onChange={handleChange}
                            placeholder=" "
                            className="peer h-10 w-full border border-gray-300 px-3 rounded-lg text-sm focus:outline-none focus:border-orange-500 transition-all duration-200"
                        />
                        <label className={`absolute left-3 bg-white px-1 transition-all duration-200 pointer-events-none ${formData.role ? 'text-[11px] -top-2 text-gray-600 font-medium' : 'text-xs text-gray-500 top-2.5'}`}>
                            Role
                        </label>
                    </div>
                    {isGlobalAdmin ? (
                        <div className="relative">
                            <div className="h-10 w-full border border-gray-200 bg-gray-50 px-3 rounded-lg flex items-center text-xs font-semibold text-gray-700 gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                                <span className="truncate">SSISM (Institution Wide)</span>
                            </div>
                            <label className="absolute left-3 bg-white px-1 text-[11px] -top-2 text-gray-500 pointer-events-none font-medium">
                                Department
                            </label>
                        </div>
                    ) : (
                        <div className="relative">
                            <input
                                type="text"
                                name="department"
                                value={formData.department}
                                onChange={handleChange}
                                placeholder=" "
                                className="peer h-10 w-full border border-gray-300 px-3 rounded-lg text-sm focus:outline-none focus:border-orange-500 transition-all duration-200"
                            />
                            <label className={`absolute left-3 bg-white px-1 transition-all duration-200 pointer-events-none ${formData.department ? 'text-[11px] -top-2 text-gray-600 font-medium' : 'text-xs text-gray-500 top-2.5'}`}>
                                Department
                            </label>
                        </div>
                    )}
                </div>

                <label className="inline-flex items-center space-x-2 cursor-pointer">
                    <input
                        type="checkbox"
                        name="isActive"
                        checked={formData.isActive}
                        onChange={handleChange}
                        className="rounded text-orange-500 focus:ring-orange-500 accent-orange-500"
                    />
                    <span className="text-xs font-semibold text-gray-700">Active</span>
                </label>
            </form>

            {/* Security Actions Row (2FA & Password) */}
            <div className="border-t border-gray-200 pt-3.5 mt-3.5 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                        type="button"
                        onClick={() => setShowPasswordSection(!showPasswordSection)}
                        className="w-full flex items-center justify-between p-2.5 bg-orange-50/70 hover:bg-orange-50 border border-orange-200/80 rounded-xl transition-all cursor-pointer group shadow-2xs"
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-orange-500 text-white flex items-center justify-center shadow-xs shrink-0">
                                <FiLock className="w-4 h-4" />
                            </div>
                            <div className="text-left min-w-0">
                                <p className="text-xs font-bold text-gray-800 truncate">Change Password</p>
                                <p className="text-[10px] text-gray-500 truncate">Update login password</p>
                            </div>
                        </div>
                        <div className="text-orange-600 shrink-0 ml-1">
                            {showPasswordSection ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => setShowSecurityModal(true)}
                        className="w-full flex items-center justify-between p-2.5 bg-slate-50 hover:bg-orange-50/70 border border-slate-200 hover:border-orange-200 rounded-xl transition-all cursor-pointer group shadow-2xs"
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center shadow-xs shrink-0">
                                <FiShield className="w-4 h-4" />
                            </div>
                            <div className="text-left min-w-0">
                                <p className="text-xs font-bold text-gray-800 truncate">2FA &amp; Passkeys</p>
                                <p className="text-[10px] text-gray-500 truncate">Authenticator &amp; passkeys</p>
                            </div>
                        </div>
                        <span className="text-[11px] font-bold text-orange-600 shrink-0 ml-1">Manage</span>
                    </button>
                </div>

                {showPasswordSection && (
                    <form onSubmit={handlePasswordSubmit} className="mt-3 p-4 bg-gray-50/80 border border-gray-200 rounded-xl space-y-3 animate-in fade-in duration-200">
                        {/* Current Password */}
                        <div className="relative">
                            <input
                                type={showCurrentPass ? "text" : "password"}
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                placeholder=" "
                                className="peer h-11 w-full border border-gray-300 px-3 pr-10 rounded-lg text-sm bg-white focus:outline-none focus:border-orange-500 transition-all"
                            />
                            <label className={`absolute left-3 bg-white px-1 transition-all duration-200 pointer-events-none ${currentPassword ? 'text-xs -top-2 text-orange-600 font-semibold' : 'text-xs text-gray-400 top-3'}`}>
                                Current Password
                            </label>
                            <button
                                type="button"
                                onClick={() => setShowCurrentPass(!showCurrentPass)}
                                className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                            >
                                {showCurrentPass ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                            </button>
                        </div>

                        {/* New Password */}
                        <div className="relative">
                            <input
                                type={showNewPass ? "text" : "password"}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder=" "
                                className="peer h-11 w-full border border-gray-300 px-3 pr-10 rounded-lg text-sm bg-white focus:outline-none focus:border-orange-500 transition-all"
                            />
                            <label className={`absolute left-3 bg-white px-1 transition-all duration-200 pointer-events-none ${newPassword ? 'text-xs -top-2 text-orange-600 font-semibold' : 'text-xs text-gray-400 top-3'}`}>
                                New Password (min 6 chars)
                            </label>
                            <button
                                type="button"
                                onClick={() => setShowNewPass(!showNewPass)}
                                className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                            >
                                {showNewPass ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                            </button>
                        </div>

                        {/* Confirm New Password */}
                        <div className="relative">
                            <input
                                type={showConfirmPass ? "text" : "password"}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder=" "
                                className="peer h-11 w-full border border-gray-300 px-3 pr-10 rounded-lg text-sm bg-white focus:outline-none focus:border-orange-500 transition-all"
                            />
                            <label className={`absolute left-3 bg-white px-1 transition-all duration-200 pointer-events-none ${confirmPassword ? 'text-xs -top-2 text-orange-600 font-semibold' : 'text-xs text-gray-400 top-3'}`}>
                                Confirm New Password
                            </label>
                            <button
                                type="button"
                                onClick={() => setShowConfirmPass(!showConfirmPass)}
                                className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                            >
                                {showConfirmPass ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={isChangingPassword}
                            className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            {isChangingPassword ? (
                                <>
                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    <span>Updating Password...</span>
                                </>
                            ) : (
                                <>
                                    <FiKey size={14} />
                                    <span>Update Password</span>
                                </>
                            )}
                        </button>
                    </form>
                )}
            </div>

            {showSecurityModal && createPortal(
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
                    onClick={() => setShowSecurityModal(false)}
                >
                    <div
                        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col border border-gray-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-gray-100">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                                    <FiShield size={16} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900">Security Settings</h3>
                                    <p className="text-[11px] text-gray-400">Two-factor authentication &amp; passkeys</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSecurityModal(false)}
                                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition cursor-pointer"
                            >
                                <FiX size={18} />
                            </button>
                        </div>
                        <div className="p-4 sm:p-5 overflow-y-auto">
                            <SecuritySettings compact />
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Avatar Picker Modal */}
            <AvatarPickerModal
                isOpen={showAvatarModal}
                onClose={() => setShowAvatarModal(false)}
                onSelectAvatar={(dataUri) => {
                    setPreviewUrl(dataUri);
                    setProfileImageBase64(dataUri);
                    toast.success("Avatar selected! Click Save to apply changes.");
                }}
                onUploadPhotoClick={triggerImageUpload}
                onRemovePhoto={() => {
                    setPreviewUrl("");
                    setProfileImageBase64("");
                    toast.info("Photo removed. Click Save to apply changes.");
                }}
                currentImage={previewUrl || user?.profileImage}
                userName={user?.name}
                userRole={user?.role}
            />
        </>
    );
};

export default SettingsDrawerContent;
