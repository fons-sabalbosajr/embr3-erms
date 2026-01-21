-- Creates the export history table for ERMS records exports
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'tb_records_exporthistory')
BEGIN
  CREATE TABLE dbo.tb_records_exporthistory (
    id INT IDENTITY(1,1) PRIMARY KEY,
    filename NVARCHAR(255) NULL,
    cols NVARCHAR(MAX) NULL,
    exported_by NVARCHAR(200) NULL,
    exported_at DATETIME DEFAULT GETDATE(),
    row_count INT NULL,
    search NVARCHAR(MAX) NULL,
    notes NVARCHAR(MAX) NULL
  );
END
