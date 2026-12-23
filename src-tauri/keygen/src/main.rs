#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use eframe::egui;
use flexidose_core::license::{expected_checksum, validate_license_key};

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("FlexiMix License Key Generator")
            .with_inner_size([480.0, 340.0])
            .with_resizable(false),
        ..Default::default()
    };
    eframe::run_native(
        "FlexiMix License Key Generator",
        options,
        Box::new(|_cc| Ok(Box::new(KeygenApp::default()))),
    )
}

#[derive(Default)]
struct KeygenApp {
    hw_input: String,
    generated_key: Option<String>,
    generate_error: Option<String>,

    verify_key: String,
    verify_hw: String,
    verify_result: Option<bool>,

    copied: bool,
    copy_timer: f64,
}

impl eframe::App for KeygenApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        // Reset copy feedback after 2 seconds
        if self.copied {
            self.copy_timer += ctx.input(|i| i.unstable_dt) as f64;
            if self.copy_timer > 2.0 {
                self.copied = false;
                self.copy_timer = 0.0;
            }
            ctx.request_repaint();
        }

        egui::CentralPanel::default().show(ctx, |ui| {
            ui.add_space(12.0);

            // Header
            ui.horizontal(|ui| {
                ui.add_space(16.0);
                ui.vertical(|ui| {
                    ui.heading("FlexiMix License Key Generator");
                    ui.label(
                        egui::RichText::new("Hectronic India Pvt Ltd — Internal Use Only")
                            .small()
                            .color(egui::Color32::GRAY),
                    );
                });
            });

            ui.add_space(16.0);
            ui.separator();
            ui.add_space(12.0);

            // ── Generate section ──────────────────────────────────────────
            ui.add_space(4.0);
            ui.horizontal(|ui| {
                ui.add_space(16.0);
                ui.vertical(|ui| {
                    ui.label(egui::RichText::new("GENERATE LICENSE KEY").strong().small());
                    ui.add_space(6.0);

                    ui.horizontal(|ui| {
                        ui.label("Hardware ID:");
                        let resp = ui.add(
                            egui::TextEdit::singleline(&mut self.hw_input)
                                .hint_text("e.g. A1B2C3D4")
                                .desired_width(140.0)
                                .char_limit(8),
                        );
                        if resp.changed() {
                            self.hw_input = self.hw_input.to_uppercase();
                            self.generated_key = None;
                            self.generate_error = None;
                        }

                        if ui.button("Generate").clicked() {
                            self.generate_error = None;
                            self.generated_key = None;
                            let hw = self.hw_input.trim().to_uppercase();
                            if hw.len() != 8 || !hw.chars().all(|c| c.is_ascii_alphanumeric()) {
                                self.generate_error =
                                    Some("Hardware ID must be exactly 8 alphanumeric characters.".into());
                            } else {
                                let checksum = expected_checksum(&hw);
                                self.generated_key = Some(format!("FMIX-{hw}-{checksum}"));
                            }
                        }
                    });

                    if let Some(ref err) = self.generate_error {
                        ui.add_space(4.0);
                        ui.label(egui::RichText::new(err).color(egui::Color32::RED).small());
                    }

                    if let Some(ref key) = self.generated_key.clone() {
                        ui.add_space(8.0);
                        ui.horizontal(|ui| {
                            ui.label("License Key:");
                            ui.add(
                                egui::TextEdit::singleline(&mut key.clone())
                                    .desired_width(200.0)
                                    .interactive(false),
                            );
                            let copy_label = if self.copied { "✓ Copied" } else { "Copy" };
                            if ui.button(copy_label).clicked() {
                                ctx.copy_text(key.clone());
                                self.copied = true;
                                self.copy_timer = 0.0;
                            }
                        });
                    }
                });
            });

            ui.add_space(16.0);
            ui.separator();
            ui.add_space(12.0);

            // ── Verify section ────────────────────────────────────────────
            ui.horizontal(|ui| {
                ui.add_space(16.0);
                ui.vertical(|ui| {
                    ui.label(egui::RichText::new("VERIFY LICENSE KEY").strong().small());
                    ui.add_space(6.0);

                    ui.horizontal(|ui| {
                        ui.label("License Key: ");
                        let r = ui.add(
                            egui::TextEdit::singleline(&mut self.verify_key)
                                .hint_text("FMIX-XXXXXXXX-XXXX")
                                .desired_width(200.0),
                        );
                        if r.changed() {
                            self.verify_key = self.verify_key.to_uppercase();
                            self.verify_result = None;
                        }
                    });

                    ui.add_space(4.0);

                    ui.horizontal(|ui| {
                        ui.label("Hardware ID:");
                        let r = ui.add(
                            egui::TextEdit::singleline(&mut self.verify_hw)
                                .hint_text("A1B2C3D4")
                                .desired_width(140.0)
                                .char_limit(8),
                        );
                        if r.changed() {
                            self.verify_hw = self.verify_hw.to_uppercase();
                            self.verify_result = None;
                        }

                        if ui.button("Verify").clicked() {
                            let valid = validate_license_key(
                                self.verify_key.trim(),
                                self.verify_hw.trim(),
                            );
                            self.verify_result = Some(valid);
                        }
                    });

                    if let Some(valid) = self.verify_result {
                        ui.add_space(6.0);
                        if valid {
                            ui.label(
                                egui::RichText::new("✓ Key is VALID")
                                    .color(egui::Color32::from_rgb(34, 197, 94))
                                    .strong(),
                            );
                        } else {
                            ui.label(
                                egui::RichText::new("✗ Key is INVALID")
                                    .color(egui::Color32::RED)
                                    .strong(),
                            );
                        }
                    }
                });
            });

            ui.add_space(16.0);
            ui.separator();
            ui.add_space(8.0);

            ui.horizontal(|ui| {
                ui.add_space(16.0);
                ui.label(
                    egui::RichText::new("© 2025 Hectronic India Pvt Ltd. Internal use only.")
                        .small()
                        .color(egui::Color32::GRAY),
                );
            });
        });
    }
}
