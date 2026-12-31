// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The PC's SMBIOS data, where its board's IDs are.

use windows_sys::Win32::System::SystemInformation::{GetSystemFirmwareTable, RSMB};

/// The raw SMBIOS data, with the header Windows puts in front of it.
pub fn smbios() -> Option<Vec<u8>> {
    // SAFETY: with no buffer the call only tells the size.
    let size = unsafe { GetSystemFirmwareTable(RSMB, 0, std::ptr::null_mut(), 0) };
    if size == 0 {
        return None;
    }
    let mut table = vec![0u8; size as usize];
    // SAFETY: the buffer is writable for the `size` bytes it is said to hold.
    let written = unsafe { GetSystemFirmwareTable(RSMB, 0, table.as_mut_ptr(), size) };
    if written == 0 || written > size {
        return None;
    }
    table.truncate(written as usize);
    Some(table)
}
