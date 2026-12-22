//! LEASH-1: programs Athena starts never outlive her.
//!
//! Closing her window stops them. If she crashes or is ended from Task
//! Manager, nothing of hers runs any more, and the engine would keep a big
//! brain in graphics memory with no window to stop it. Windows ends every
//! program in a job when the last handle to it closes, and Windows itself
//! closes this one. Only her own helpers are put in it, never an app the
//! owner asked her to open or an update's installer.
use std::os::windows::io::RawHandle;
use std::sync::OnceLock;
use windows_sys::Win32::Foundation::HANDLE;
use windows_sys::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation, SetInformationJobObject,
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
};

/// A job that ends its programs when its handle closes, or null.
fn new_job() -> HANDLE {
    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        let size = std::mem::size_of_val(&limits) as u32;
        if !job.is_null() && SetInformationJobObject(job, JobObjectExtendedLimitInformation, (&raw const limits).cast(), size) == 0 {
            windows_sys::Win32::Foundation::CloseHandle(job);
            return std::ptr::null_mut();
        }
        job
    }
}

/// Tie a program to Athena's own life. If Windows refuses, it runs as before.
pub fn hold(program: RawHandle) {
    static JOB: OnceLock<usize> = OnceLock::new();
    let job = *JOB.get_or_init(|| new_job() as usize) as HANDLE;
    if !job.is_null() {
        unsafe { AssignProcessToJobObject(job, program) };
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::windows::io::AsRawHandle;

    #[test]
    fn a_program_ends_when_its_job_closes() {
        let job = new_job();
        assert!(!job.is_null());
        let mut program = std::process::Command::new("cmd").args(["/c", "pause"])
            .stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::null()).spawn().unwrap();
        assert_ne!(unsafe { AssignProcessToJobObject(job, program.as_raw_handle()) }, 0);
        std::thread::sleep(std::time::Duration::from_millis(500));
        assert!(program.try_wait().unwrap().is_none(), "it runs while the job is open");
        unsafe { windows_sys::Win32::Foundation::CloseHandle(job) };
        for _ in 0..50 {
            if program.try_wait().unwrap().is_some() { return; }
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        let _ = program.kill();
        panic!("it was still running");
    }
}
