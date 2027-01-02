-- Until now these networks could only look at the Page, without what is private in it. From here on they
-- spare the whole login, which the Administrator never agreed to, so the list starts empty again.
UPDATE `settings` SET `open_networks` = '[]';
